import { addBreadcrumb } from "@sentry/react-native"
import { ArtsyNativeModule } from "app/NativeModules/ArtsyNativeModule"
import { AppState, NativeEventSubscription, Platform } from "react-native"

const RETRY_DELAY_MS = 2000
const MAX_RETRIES = 5

type Listener = () => void

// `undefined` until the first answer, `null` when StoreKit has no storefront.
let countryCode: string | null | undefined
let pendingLookup = false
let retries = 0
let retryTimer: ReturnType<typeof setTimeout> | undefined
let appStateSubscription: NativeEventSubscription | undefined
const listeners = new Set<Listener>()

const setCountryCode = (code: string | null) => {
  if (code === countryCode) {
    return
  }
  countryCode = code
  listeners.forEach((listener) => listener())
}

// StoreKit can report no storefront right after launch, so an unknown answer is looked up again.
const lookUp = async () => {
  if (pendingLookup || countryCode) {
    return
  }

  clearTimeout(retryTimer)
  pendingLookup = true
  const code = await ArtsyNativeModule.getStorefrontCountryCode().catch((error) => {
    addBreadcrumb({
      category: "storefront",
      message: "Storefront lookup failed",
      level: "warning",
      data: { error: String(error) },
    })
    return null
  })
  pendingLookup = false
  setCountryCode(code)

  if (code) {
    return
  }

  if (retries >= MAX_RETRIES) {
    addBreadcrumb({
      category: "storefront",
      message: "Storefront still unknown after retries",
      level: "warning",
    })
    return
  }

  if (listeners.size) {
    retries += 1
    retryTimer = setTimeout(lookUp, RETRY_DELAY_MS)
  }
}

export const getStorefrontCountryCodeSnapshot = () => {
  return Platform.OS === "ios" ? countryCode : null
}

export const subscribeToStorefrontCountryCode = (listener: Listener) => {
  if (Platform.OS !== "ios") {
    return () => {}
  }

  listeners.add(listener)

  if (listeners.size === 1) {
    retries = 0
    appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        retries = 0
        lookUp()
      }
    })
  }
  lookUp()

  return () => {
    listeners.delete(listener)

    if (!listeners.size) {
      appStateSubscription?.remove()
      appStateSubscription = undefined
      clearTimeout(retryTimer)
    }
  }
}
