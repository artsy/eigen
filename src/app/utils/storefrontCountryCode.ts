import { addBreadcrumb } from "@sentry/react-native"
import { ArtsyNativeModule } from "app/NativeModules/ArtsyNativeModule"
import { AppState, NativeEventSubscription, Platform } from "react-native"

type Listener = () => void

// `undefined` until the first answer, `null` when StoreKit has no storefront.
let countryCode: string | null | undefined
let pendingLookup = false
let appStateSubscription: NativeEventSubscription | undefined
const listeners = new Set<Listener>()

const setCountryCode = (code: string | null) => {
  if (code === countryCode) {
    return
  }
  countryCode = code
  listeners.forEach((listener) => listener())
}

// StoreKit 2's `Storefront.current` awaits StoreKit, so a single lookup is enough at launch.
// We look again on foreground to catch an Apple ID region switch while the app was backgrounded.
const lookUp = async () => {
  if (pendingLookup || countryCode) {
    return
  }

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
    appStateSubscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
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
    }
  }
}
