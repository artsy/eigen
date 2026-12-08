import { renderHook } from "@testing-library/react-native"
import {
  initializeQueryPrefetchingScreens,
  useInitializeQueryPrefetching,
  usePrefetch,
} from "app/utils/queryPrefetching"
import { fetchQuery } from "react-relay"
import type { RouteScreens } from "app/Navigation/routes"

jest.unmock("app/utils/queryPrefetching")

jest.mock("app/utils/hooks/useEchoMessage", () => ({
  useEchoMessage: () => undefined,
}))

jest.mock("app/system/navigation/utils/matchRoute", () => ({
  matchRoute: () => ({ type: "match", module: "Artist", params: { artistID: "banksy" } }),
}))

jest.mock("react-relay", () => ({
  ...jest.requireActual("react-relay"),
  fetchQuery: jest.fn(),
}))

const mockFetchQuery = fetchQuery as jest.Mock
const subscribe = jest.fn()
const artistQuery = { id: "ArtistQuery" }

const screens = {
  Artist: {
    Component: () => null,
    queries: [artistQuery],
    prepareVariables: [({ artistID }: { artistID: string }) => ({ artistID, extra: true })],
  },
} as unknown as RouteScreens

describe("queryPrefetching", () => {
  beforeEach(async () => {
    // The registered screens are module state, so clear them to keep each test independent.
    initializeQueryPrefetchingScreens(undefined as unknown as RouteScreens)
    mockFetchQuery.mockReset()
    mockFetchQuery.mockReturnValue({ subscribe })
    subscribe.mockClear()

    await renderHook(() => useInitializeQueryPrefetching())
  })

  it("warns and fetches nothing when no screens were registered", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {})

    await usePrefetch()("/artist/banksy")

    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("Call initializeQueryPrefetchingScreens at app start")
    )
    expect(mockFetchQuery).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it("prefetches the registered screen's queries with its variables", async () => {
    initializeQueryPrefetchingScreens(screens)

    await usePrefetch()("/artist/banksy")

    expect(mockFetchQuery).toHaveBeenCalledTimes(1)
    expect(mockFetchQuery).toHaveBeenCalledWith(
      expect.anything(),
      artistQuery,
      { artistID: "banksy", extra: true },
      expect.objectContaining({ fetchPolicy: "store-or-network" })
    )
    expect(subscribe).toHaveBeenCalledTimes(1)
  })
})
