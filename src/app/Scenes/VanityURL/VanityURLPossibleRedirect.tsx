import { Flex, Text, Spinner, Button } from "@artsy/palette-mobile"
import { ArtsyWebViewPage } from "app/Components/ArtsyWebView"
import { Stack } from "app/Components/Stack"
import { GlobalStore } from "app/store/GlobalStore"
// eslint-disable-next-line no-restricted-imports
import { goBack, navigate } from "app/system/navigation/navigate"
import { matchRoute } from "app/system/navigation/utils/matchRoute"
import { useEnvironment } from "app/utils/hooks/useEnvironment"
import { stringify } from "query-string"
import React, { useEffect, useState } from "react"
import { Linking } from "react-native"
import { URL } from "react-native-url-polyfill"

function join(...parts: string[]) {
  return parts.map((s) => s.replace(/(^\/+|\/+$)/g, "")).join("/")
}

// The probe carries X-Access-Token, so drop values resolving off artsy.net; parse (not regex) to catch whitespace/backslash tricks.
// can break valid values that look like a scheme, such as term=Artist: Banksy, accepting for security reasons.
function staysOnSite(value: string, webURL: string) {
  try {
    return new URL(value, webURL).origin === new URL(webURL).origin
  } catch {
    return false
  }
}

function sanitizeQueryParams(params: Record<string, unknown>, webURL: string) {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => {
      const values = Array.isArray(value) ? value : [value]
      return values.every((v) => typeof v !== "string" || staysOnSite(v, webURL))
    })
  )
}

function buildResolvedURL(webURL: string, slug: string, queryParams?: Record<string, unknown>) {
  // matchRoute folds the hash into queryParams; lift it out so it doesn't stringify as ?hashFragment=.
  const { hashFragment, ...rest } = queryParams ?? {}
  const query = stringify(sanitizeQueryParams(rest, webURL), { arrayFormat: "index" })
  const hash = typeof hashFragment === "string" ? `#${hashFragment}` : ""

  return join(webURL, slug) + (query ? `?${query}` : "") + hash
}

export const VanityURLPossibleRedirect: React.FC<{
  slug: string
  queryParams?: Record<string, unknown>
}> = ({ slug, queryParams }) => {
  const [jsx, setJSX] = useState(<Loading />)

  const authenticationToken = GlobalStore.useAppState((store) => store.auth.userAccessToken)
  const webURL = useEnvironment().webURL
  const resolvedURL = buildResolvedURL(webURL, slug, queryParams)

  useEffect(() => {
    fetch(resolvedURL, {
      method: "HEAD",
      headers: { "X-Access-Token": authenticationToken ?? "" },
    })
      .then((response) => {
        if (!response.ok) {
          // Test this with any junk, e.g. `artsy:///asdfasdfasdf`
          setJSX(<NotFound url={resolvedURL} />)
          return
        }

        const screen = matchRoute(response.url)
        if (screen.type === "external_url") {
          // not sure if we have any URLs in force that would trigger this, but better safe than sorry!
          goBack()
          navigate(response.url)
        } else if (screen.module === "ReactWebView") {
          // Test this with `artsy:///artsy-vanguard-2019` which force should redirect to /series/artsy-vanguard-2019
          setJSX(<ArtsyWebViewPage url={response.url} />)
        } else if (screen.module === "VanityURLEntity" && slug === (screen.params as any).slug) {
          // No redirect, it's some other kind of single-segment URI path.
          // Just show the web version of this page.
          // Test this with `artsy:///identity-verification-faq`
          setJSX(<ArtsyWebViewPage url={response.url} />)
        } else {
          // The app has a native screen for the redirect URL, let's show it.
          // Test this with `artsy:///auction` which force should redirect to /auctions

          // TODO: add `replace` mode of navigation
          goBack()
          navigate(response.url)
        }
      })
      .catch(() => {
        setJSX(<NotFound url={resolvedURL} />)
      })
  }, [])

  return jsx
}

const Loading: React.FC<{}> = ({}) => {
  return (
    <Flex style={{ flex: 1 }} flexDirection="row" alignItems="center" justifyContent="center">
      <Spinner />
    </Flex>
  )
}

const NotFound: React.FC<{ url: string }> = ({ url }) => {
  return (
    <Stack style={{ flex: 1 }} mx={2} alignItems="center" justifyContent="center">
      <Text variant="lg-display">404</Text>
      <Text variant="sm" textAlign="center">
        We can't find that page.
      </Text>

      <Button
        variant="outline"
        onPress={() => {
          Linking.openURL(url)
        }}
      >
        Open in browser
      </Button>
    </Stack>
  )
}
