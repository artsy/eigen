import { CityItinerariesQuery } from "__generated__/CityItinerariesQuery.graphql"
import { fetchQuery, graphql } from "react-relay"
import { IEnvironment, createOperationDescriptor, getRequest } from "relay-runtime"

/** The "Your Itineraries" screen's query (`CityItineraries.tsx`). */
export const CityItinerariesScreenQuery = graphql`
  query CityItinerariesQuery {
    me {
      ...CityItineraries_me
    }
  }
`

/**
 * Refreshes the "Your Itineraries" screen's list after an itinerary is created or a stop is
 * added or removed elsewhere. The screen reads store-or-network, so once opened it would keep
 * showing the old list — no new itinerary, old counts — until the app restarts.
 *
 * Refetched rather than patched with an updater: the server owns the order, the counts and the
 * hero images. Skipped when the list isn't in the store, since the screen then fetches it on open.
 */
export const refetchCityItineraries = (environment: IEnvironment) => {
  const operation = createOperationDescriptor(getRequest(CityItinerariesScreenQuery), {})

  if (environment.check(operation).status === "missing") return Promise.resolve(undefined)

  return fetchQuery<CityItinerariesQuery>(
    environment,
    CityItinerariesScreenQuery,
    {},
    { fetchPolicy: "network-only" }
  ).toPromise()
}
