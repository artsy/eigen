import {
  getStorefrontCountryCodeSnapshot,
  subscribeToStorefrontCountryCode,
} from "app/utils/storefrontCountryCode"
import { useSyncExternalStore } from "react"

/** `undefined` while loading, `null` when the storefront is unknown. */
export const useStorefrontCountryCode = () => {
  return useSyncExternalStore(subscribeToStorefrontCountryCode, getStorefrontCountryCodeSnapshot)
}
