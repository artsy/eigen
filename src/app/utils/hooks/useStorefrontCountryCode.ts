import {
  getCachedStorefrontCountryCode,
  loadStorefrontCountryCode,
} from "app/utils/storefrontCountryCode"
import { useEffect, useState } from "react"

/** `undefined` while loading, `null` when the storefront is unknown. */
export const useStorefrontCountryCode = () => {
  const [countryCode, setCountryCode] = useState<string | null | undefined>(
    getCachedStorefrontCountryCode
  )

  useEffect(() => {
    if (getCachedStorefrontCountryCode()) {
      return
    }

    let isMounted = true
    loadStorefrontCountryCode().then((code) => {
      if (isMounted) setCountryCode(code)
    })
    return () => {
      isMounted = false
    }
  }, [])

  return countryCode
}
