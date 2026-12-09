import { addBreadcrumb } from "@sentry/react-native"
import { ArtsyNativeModule } from "app/NativeModules/ArtsyNativeModule"
import { AppState, NativeEventSubscription, Platform } from "react-native"

// A hung `Storefront.current` must not pin the status on "loading" for the session.
const LOOKUP_TIMEOUT_MS = 5000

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

// The foreground re-check only recovers an unknown result; once a code is known it is kept for the
// session. A mid-session region switch would need `Storefront.updates`.
const lookUp = async () => {
  if (pendingLookup || countryCode) {
    return
  }

  pendingLookup = true

  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<null>((resolve) => {
    timeoutId = setTimeout(() => {
      addBreadcrumb({
        category: "storefront",
        message: "Storefront lookup timed out",
        level: "warning",
      })
      resolve(null)
    }, LOOKUP_TIMEOUT_MS)
  })

  const lookup = ArtsyNativeModule.getStorefrontCountryCode().catch((error) => {
    addBreadcrumb({
      category: "storefront",
      message: "Storefront lookup failed",
      level: "warning",
      data: { error: String(error) },
    })
    return null
  })

  const code = await Promise.race([lookup, timeout])
  clearTimeout(timeoutId)
  pendingLookup = false
  setCountryCode(code)

  // The timeout fails open to "enabled", so honor the real answer if it still arrives late.
  if (!code) {
    lookup.then((late) => {
      if (late) {
        setCountryCode(late)
      }
    })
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
