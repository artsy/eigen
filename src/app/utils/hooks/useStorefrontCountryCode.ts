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

  // Only dev/staff can enable this toggle, so normal users are unaffected.
  return simulateChinaStorefront ? "CHN" : countryCode
}
