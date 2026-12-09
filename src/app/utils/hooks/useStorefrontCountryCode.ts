import { useDevToggle } from "app/utils/hooks/useDevToggle"
import {
  getStorefrontCountryCodeSnapshot,
  subscribeToStorefrontCountryCode,
} from "app/utils/storefrontCountryCode"
import { useSyncExternalStore } from "react"

/** `undefined` while loading, `null` when the storefront is unknown. */
export const useStorefrontCountryCode = () => {
  const simulateChinaStorefront = useDevToggle("DTSimulateChinaStorefront")
  const countryCode = useSyncExternalStore(
    subscribeToStorefrontCountryCode,
    getStorefrontCountryCodeSnapshot
  )

  // Dev toggles are always off in release builds, so this is a no-op in production.
  return simulateChinaStorefront ? "CHN" : countryCode
}
