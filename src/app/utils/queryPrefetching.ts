import { matchRoute } from "app/system/navigation/utils/matchRoute"
import { getRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { useEchoMessage } from "app/utils/hooks/useEchoMessage"
import { RateLimiter } from "limiter"
import { useEffect } from "react"
import { fetchQuery, GraphQLTaggedNode } from "react-relay"
import { OperationType, Variables, VariablesOf } from "relay-runtime"
import { logPrefetching } from "./loggers"
import type { RouteScreens } from "app/Navigation/routeScreens"

const DEFAULT_QUERIES_PER_INTERVAL = 60

let limiter: RateLimiter
// Passed in by the app rather than imported, so that the many components that prefetch don't
// import every screen in the app (which would make every test related to every screen).
let routeScreens: RouteScreens | undefined

export const usePrefetch = () => {
  return prefetchRoute
}

const prefetchRoute = async <TQuery extends OperationType>(
  route?: string | null,
  extraVariables?: VariablesOf<TQuery>,
  onComplete?: () => void
) => {
  if (!route) return null

  if (await isRateLimited()) {
    if (logPrefetching) console.log("[queryPrefetching] Rate limit reached.")
    return
  }

  const result = matchRoute(route)

  if (result.type !== "match") {
    return
  }

  if (!routeScreens) {
    if (__DEV__) {
      console.warn(
        "[queryPrefetching] can not prefetch because no screens were registered. Call initializeQueryPrefetchingScreens at app start."
      )
    }
    return
  }

  const module = routeScreens[result.module]

  const queries = module?.queries

  if (!queries) {
    if (logPrefetching)
      console.warn(
        `[queryPrefetching] can not prefetch ${route} because no matching queries were found. Did you forget to add "queries" to routeScreens.tsx?`
      )

    return
  }

  return queries.map((query, index) => {
    const variables = (() => {
      const prepareVariables = module?.prepareVariables?.[index]

      if (!prepareVariables) {
        return result.params
      }

      return prepareVariables(result.params)
    })()

    return prefetchQuery({
      query,
      variables: { ...variables, ...extraVariables },
      route,
      onComplete,
    })
  })
}

export const prefetchQuery = async <T extends Variables>({
  query,
  variables,
  route,
  onComplete,
}: {
  query: GraphQLTaggedNode
  variables?: T
  route?: string
  onComplete?: () => void
}) => {
  const environment = getRelayEnvironment()

  return fetchQuery(environment, query, variables ?? {}, {
    fetchPolicy: "store-or-network",
    networkCacheConfig: {
      force: false,
    },
  }).subscribe({
    complete: () => {
      if (logPrefetching) {
        console.log("[queryPrefetching] Completed prefetching", route, {
          variables,
        })
      }

      if (onComplete) {
        onComplete()
      }
    },
    error: () => {
      console.error("[queryPrefetching] Error prefetching", route, { variables })
    },
  })
}

/** Gives prefetching the queries of every screen. Call once, at app start. */
export const initializeQueryPrefetchingScreens = (screens: RouteScreens) => {
  routeScreens = screens
}

// Initializes the rate limiter because we load parameters from Echo.
export const useInitializeQueryPrefetching = () => {
  const echoRateLimit = useEchoMessage("EigenQueryPrefetchingRateLimit")

  useEffect(() => {
    const queriesPerInterval = Number(echoRateLimit || DEFAULT_QUERIES_PER_INTERVAL)

    limiter = new RateLimiter({
      tokensPerInterval: queriesPerInterval,
      interval: "minute",
      fireImmediately: true,
    })
  }, [echoRateLimit])
}

// Limit requests and don't execute when rate limit is reached.
const isRateLimited = async () => {
  const remainingRequests = await limiter.removeTokens(1)

  return remainingRequests < 0
}
