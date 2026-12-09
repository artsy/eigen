import { ArtsyNativeModule } from "app/NativeModules/ArtsyNativeModule"

let cachedCountryCode: string | undefined
let pendingLookup: Promise<string | null> | undefined

export const getCachedStorefrontCountryCode = () => cachedCountryCode

// StoreKit can report no storefront right after launch, so only a real answer is cached.
export const loadStorefrontCountryCode = () => {
  pendingLookup ??= ArtsyNativeModule.getStorefrontCountryCode()
    .catch(() => null)
    .then((countryCode) => {
      cachedCountryCode = countryCode ?? undefined
      pendingLookup = undefined
      return countryCode
    })

  return pendingLookup
}
