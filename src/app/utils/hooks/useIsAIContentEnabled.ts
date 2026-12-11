import { useStorefrontCountryCode } from "app/utils/hooks/useStorefrontCountryCode"

const AI_CONTENT_BLOCKED_STOREFRONTS = ["CHN"]

// Apple requires China App Store apps to turn off AI-generated content or file for it.
// Every feature that shows it should go through these hooks.
export const useAIContentStatus = (): "loading" | "enabled" | "blocked" => {
  const storefront = useStorefrontCountryCode()

  if (storefront === undefined) {
    return "loading"
  }

  return storefront && AI_CONTENT_BLOCKED_STOREFRONTS.includes(storefront) ? "blocked" : "enabled"
}

export const useIsAIContentEnabled = () => useAIContentStatus() === "enabled"
