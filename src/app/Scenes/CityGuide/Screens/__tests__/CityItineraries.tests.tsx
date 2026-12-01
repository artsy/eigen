import { act, fireEvent, screen, waitFor } from "@testing-library/react-native"
import { CityItinerariesScreenQueryRenderer } from "app/Scenes/CityGuide/Screens/CityItineraries"
import { refetchCityItineraries } from "app/Scenes/CityGuide/utils/CityItinerariesQuery"
import { navigate } from "app/system/navigation/navigate"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { RefreshControl } from "react-native"
import RNShare from "react-native-share"
import { MockPayloadGenerator } from "relay-test-utils"

// The React Native jest preset's RefreshControl mock keeps a reference to the last mounted
// instance, which lets us pull to refresh without walking the render tree.
const pullToRefresh = () => (RefreshControl as any).latestRef.props.onRefresh()

// Resolves the way the share sheet does when it is closed without sharing.
jest.mock("react-native-share", () => ({
  open: jest.fn().mockResolvedValue({ success: false, dismissedAction: true }),
}))

describe("CityItineraries", () => {
  const { renderWithRelay } = setupTestWrapper({
    Component: CityItinerariesScreenQueryRenderer,
  })
  const props = { citySlug: "london-united-kingdom" }

  const itinerary = (
    internalID: string,
    name: string,
    stopsCounts: number[],
    citySlug = "london-united-kingdom"
  ) => ({
    internalID,
    slug: null,
    citySlug,
    title: name,
    isCurated: false,
    shareToken: null,
    heroImage: { resized: { url: `https://example.com/${internalID}.jpg` }, url: null },
    stopsCount: stopsCounts.reduce((a, b) => a + b, 0),
  })

  const connection = (nodes: object[]) => ({
    Me: () => ({ itinerariesConnection: { edges: nodes.map((node) => ({ node })) } }),
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("renders the title and a row per itinerary", async () => {
    await renderWithRelay(
      connection([itinerary("a", "London Oct 2026", [10, 6]), itinerary("b", "Berlin", [3])]),
      props
    )

    expect(await screen.findByText("Your Itineraries")).toBeOnTheScreen()
    expect(screen.getByText("London Oct 2026")).toBeOnTheScreen()
    expect(screen.getByText("16 stops")).toBeOnTheScreen()
    expect(screen.getByText("Berlin")).toBeOnTheScreen()
  })

  it("tracks the screen view", async () => {
    await renderWithRelay(connection([itinerary("a", "London Oct 2026", [1])]), props)

    await screen.findByText("Your Itineraries")

    expect(mockTrackEvent).toHaveBeenCalledWith({
      action: "screen",
      context_screen_owner_type: "cityGuideItineraries",
      context_screen_owner_slug: "london-united-kingdom",
    })
  })

  it("opens an itinerary when its row is tapped", async () => {
    await renderWithRelay(connection([itinerary("a", "London Oct 2026", [1])]), props)

    await fireEvent.press(await screen.findByText("London Oct 2026"))

    expect(navigate).toHaveBeenCalledWith("/city-guide/london-united-kingdom/itinerary/a")
  })

  // The list is every itinerary the user has, not just this city's, so a row opens under its own.
  it("opens an itinerary from another city under that city", async () => {
    await renderWithRelay(
      connection([itinerary("b", "Berlin Nov 2026", [2], "berlin-germany")]),
      props
    )

    await fireEvent.press(await screen.findByText("Berlin Nov 2026"))

    expect(navigate).toHaveBeenCalledWith("/city-guide/berlin-germany/itinerary/b")
  })

  it("renders a share control per row", async () => {
    await renderWithRelay(connection([itinerary("a", "London Oct 2026", [1])]), props)

    expect(await screen.findByLabelText("Share London Oct 2026")).toBeOnTheScreen()
  })

  it("mints a share token and shares the link when pressed", async () => {
    const view = await renderWithRelay(connection([itinerary("a", "London Oct 2026", [1])]), props)

    await fireEvent.press(await screen.findByLabelText("Share London Oct 2026"))

    await waitFor(() =>
      expect(view.env.mock.getMostRecentOperation().request.node.params.name).toBe(
        "useItineraryShareMintTokenMutation"
      )
    )
    expect(view.env.mock.getMostRecentOperation().request.variables.input).toEqual({
      id: "a",
      generateShareToken: true,
    })

    view.env.mock.resolveMostRecentOperation((operation) =>
      MockPayloadGenerator.generate(operation, {
        Mutation: () => ({
          updateItinerary: {
            responseOrError: {
              __typename: "ItineraryMutationSuccess",
              itinerary: { internalID: "a", shareToken: "abc123" },
            },
          },
        }),
      })
    )

    await waitFor(() => expect(RNShare.open).toHaveBeenCalled())
    expect(RNShare.open).toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.stringContaining(
          "https://staging.artsy.net/city-guide/london-united-kingdom/itinerary/a?shareToken=abc123"
        ),
      })
    )
  })

  it("tracks tappedShare against the list screen, not the itinerary", async () => {
    await renderWithRelay(
      connection([{ ...itinerary("a", "London Oct 2026", [1]), shareToken: "abc123" }]),
      props
    )

    await fireEvent.press(await screen.findByLabelText("Share London Oct 2026"))

    await waitFor(() =>
      expect(mockTrackEvent).toHaveBeenCalledWith({
        action: "tappedShare",
        context_module: "cityGuideCard",
        context_screen_owner_type: "cityGuideItineraries",
        context_screen_owner_id: undefined,
        context_screen_owner_slug: "london-united-kingdom",
      })
    )
  })

  it("says so when the user has no itineraries here", async () => {
    await renderWithRelay(connection([]), props)

    expect(await screen.findByText(/haven’t started an itinerary/)).toBeOnTheScreen()
  })

  it("refetches the list on pull to refresh", async () => {
    const view = await renderWithRelay(
      { Me: () => ({ itinerariesConnection: { edges: [{ node: itinerary("a", "A", [2]) }] } }) },
      props
    )

    await screen.findByText("A")

    await act(() => {
      pullToRefresh()
    })

    const listOperations = () =>
      view.env.mock
        .getAllOperations()
        .filter(
          (operation) => operation.request.node.params.name !== "useItineraryFallbackImageQuery"
        )

    await waitFor(() => expect(listOperations().length).toBe(1))
    const refetchOperation = listOperations()[0]
    expect(refetchOperation.request.node.params.name).toBe("CityItinerariesPaginationQuery")

    // The refetch suspends the list (Suspense hides it) until the query resolves
    await act(() => {
      view.env.mock.resolve(
        refetchOperation,
        MockPayloadGenerator.generate(refetchOperation, {
          Me: () => ({ itinerariesConnection: { edges: [{ node: itinerary("a", "A", [2]) }] } }),
        })
      )
    })

    expect(await screen.findByText("A")).toBeOnTheScreen()
  })

  // PBRW-2307: an itinerary created from the add-to-itinerary sheet never showed here, because
  // the list it had already loaded was served from the store until the app restarted.
  it("shows an itinerary created elsewhere once refetched", async () => {
    const view = await renderWithRelay(connection([itinerary("a", "First", [2])]), props)

    await screen.findByText("First")

    void refetchCityItineraries(view.env)

    const refetch = view.env.mock
      .getAllOperations()
      .find((operation) => operation.request.node.params.name === "CityItinerariesQuery")
    expect(refetch).toBeDefined()

    await act(() => {
      view.env.mock.resolve(
        refetch!,
        MockPayloadGenerator.generate(
          refetch!,
          connection([itinerary("b", "Frieze week", [1]), itinerary("a", "First", [3])])
        )
      )
    })

    expect(await screen.findByText("Frieze week")).toBeOnTheScreen()
    expect(screen.getByText("3 stops")).toBeOnTheScreen()
  })
})
