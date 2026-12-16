import { parse } from "url"

const AUTH_PATHS = ["/login", "/log_in", "/signup", "/sign_up"]

/**
 * Resolving a marketing link follows its redirects without the user's session,
 * so a page that needs one ends on Force's login page. That page's `redirectTo`
 * is where the link was going.
 */
export const unwrapLoginRedirect = (url: string) => {
  const { protocol, host, pathname, query } = parse(url, true)
  const { redirectTo } = query

  if (!pathname || !AUTH_PATHS.includes(pathname)) return url

  // Only a path on the same site: "//host/…" would leave it
  const isSitePath =
    typeof redirectTo === "string" && redirectTo.startsWith("/") && !redirectTo.startsWith("//")
  if (!isSitePath) return url

  return `${protocol}//${host}${redirectTo}`
}
