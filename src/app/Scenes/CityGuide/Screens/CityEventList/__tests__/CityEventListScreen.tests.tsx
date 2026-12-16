import { ActionType, ContextModule, OwnerType } from "@artsy/cohesion"
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native"
import { CityEventListScreen } from "app/Scenes/CityGuide/Screens/CityEventList/CityEventListScreen"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"

// `CityEventListScreen` resolves two connections behind `@include` in one query and unmasks
// each with its own plural `useFragment`. That takes an extra render pass to settle beyond
// what `renderWithRelay`'s synchronous resolve flushes (the same reason
// `RecentlyViewed.tests.tsx` waits for its placeholder to go after its own renderWithRelay
// call), so every assertion here waits for the title rather than reading the tree immediately.
describe("CityEventListScreen", () => {
  const { renderWithRelay } = setupTestWrapper({ Component: CityEventListScreen })

  it("titles itself for the shows section", async () => {
    await renderWithRelay({}, { citySlug: "london-united-kingdom", section: "shows" })

    expect(await screen.findAllByText("Current Shows")).not.toHaveLength(0)
  })

  it("titles itself for the fairs section", async () => {
    await renderWithRelay({}, { citySlug: "london-united-kingdom", section: "fairs" })

    expect(await screen.findAllByText("Current Fairs")).not.toHaveLength(0)
  })

  it("titles itself for the opening section", async () => {
    await renderWithRelay({}, { citySlug: "london-united-kingdom", section: "opening" })

    expect(await screen.findAllByText("Opening Soon")).not.toHaveLength(0)
  })

  const FARRINGDON = { slug: "farringdon", name: "Farringdon" }
  const CENTRAL_LONDON = { slug: "central-london", name: "Central London" }

  it("renders a row for every show the query returns", async () => {
    const shows = [
      { name: "Frida Kahlo", location: { cityGuideNeighborhood: FARRINGDON } },
      { name: "Tracey Emin", location: { cityGuideNeighborhood: FARRINGDON } },
    ]

    await renderWithRelay(
      {
        City: () => ({
          name: "London",
          neighborhoods: [FARRINGDON],
          showsConnection: { totalCount: shows.length, edges: shows.map((node) => ({ node })) },
        }),
      },
      { citySlug: "london-united-kingdom", section: "shows" }
    )

    // Derived from the data, not hardcoded, so growing the fixture cannot produce a false alarm.
    await waitFor(() => expect(screen.getAllByTestId("city-event-row")).toHaveLength(shows.length))
  })

  it("collapses a section when its header is pressed", async () => {
    const shows = [{ name: "Frida Kahlo", location: { cityGuideNeighborhood: FARRINGDON } }]

    await renderWithRelay(
      {
        City: () => ({
          name: "London",
          neighborhoods: [FARRINGDON],
          showsConnection: { totalCount: shows.length, edges: shows.map((node) => ({ node })) },
        }),
      },
      { citySlug: "london-united-kingdom", section: "shows" }
    )

    await waitFor(() => expect(screen.getAllByTestId("city-event-row")).toHaveLength(shows.length))

    await fireEvent.press(screen.getAllByTestId("city-event-section-header")[0])

    expect(screen.queryAllByTestId("city-event-row")).toHaveLength(0)
    expect(screen.getAllByTestId("city-event-section-header").length).toBeGreaterThan(0)
  })

  it("falls back to shows for an unrecognised route section", async () => {
    await renderWithRelay({}, { citySlug: "london-united-kingdom", section: "not-a-section" })

    await screen.findAllByText("Current Shows")
  })

  it("falls back to shows for a missing route section", async () => {
    await renderWithRelay({}, { citySlug: "london-united-kingdom", section: "" })

    await screen.findAllByText("Current Shows")
  })

  it("groups fairs by neighbourhood, not only shows", async () => {
    const fairs = [
      { name: "Frieze London", location: { cityGuideNeighborhood: FARRINGDON } },
      { name: "1-54", location: { cityGuideNeighborhood: CENTRAL_LONDON } },
    ]

    await renderWithRelay(
      {
        City: () => ({
          name: "London",
          neighborhoods: [FARRINGDON, CENTRAL_LONDON],
          fairsConnection: {
            totalCount: fairs.length,
            edges: fairs.map((node) => ({ node })),
          },
        }),
      },
      { citySlug: "london-united-kingdom", section: "fairs" }
    )

    // Two different neighbourhoods, so two named sections rather than one fallback.
    await waitFor(() =>
      expect(screen.getAllByTestId("city-event-section-header")).toHaveLength(fairs.length)
    )
    expect(screen.queryByText("More in London")).toBeNull()
  })

  it("keeps the footer count on the fetched total when a section is collapsed", async () => {
    const shows = [{ name: "Frida Kahlo", location: { cityGuideNeighborhood: FARRINGDON } }]

    await renderWithRelay(
      {
        City: () => ({
          name: "London",
          neighborhoods: [FARRINGDON],
          showsConnection: { totalCount: 143, edges: shows.map((node) => ({ node })) },
        }),
      },
      { citySlug: "london-united-kingdom", section: "shows" }
    )

    await waitFor(() => expect(screen.getAllByTestId("city-event-section-header")).toHaveLength(1))

    await fireEvent.press(screen.getAllByTestId("city-event-section-header")[0])

    // Would read "Showing 0 of 143" if the count came from the flattened visible rows.
    expect(screen.getByText(`Showing ${shows.length} of 143`)).toBeTruthy()
  })

  it("says so when there are more events than one page", async () => {
    const shows = [{ name: "Frida Kahlo", location: { cityGuideNeighborhood: FARRINGDON } }]

    await renderWithRelay(
      {
        City: () => ({
          name: "London",
          neighborhoods: [FARRINGDON],
          showsConnection: { totalCount: 143, edges: shows.map((node) => ({ node })) },
        }),
      },
      { citySlug: "london-united-kingdom", section: "shows" }
    )

    await screen.findByText(/of 143/)
  })

  it("tracks a screen view for the section it renders", async () => {
    await renderWithRelay({}, { citySlug: "london-united-kingdom", section: "fairs" })

    await screen.findAllByText("Current Fairs")

    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ context_screen_owner_slug: "london-united-kingdom" })
    )
  })

  it("tracks the cohesion screen view against cityGuideEventList", async () => {
    await renderWithRelay({}, { citySlug: "london-united-kingdom", section: "fairs" })

    await screen.findAllByText("Current Fairs")

    expect(mockTrackEvent).toHaveBeenCalledWith({
      action: ActionType.screen,
      context_screen_owner_type: OwnerType.cityGuideEventList,
      context_screen_owner_slug: "london-united-kingdom",
    })
  })

  it("shows a map toggle when there are places to map, and switches list/map mode when pressed", async () => {
    const shows = [
      {
        name: "Frida Kahlo",
        location: { cityGuideNeighborhood: FARRINGDON, coordinates: { lat: 51.5, lng: -0.1 } },
      },
    ]

    await renderWithRelay(
      {
        City: () => ({
          name: "London",
          neighborhoods: [FARRINGDON],
          showsConnection: { totalCount: shows.length, edges: shows.map((node) => ({ node })) },
        }),
      },
      { citySlug: "london-united-kingdom", section: "shows" }
    )

    const toggle = await screen.findByTestId("city-event-list-view-toggle")
    expect(await screen.findAllByTestId("city-event-row")).toHaveLength(shows.length)

    await fireEvent.press(toggle)

    // The list unmounts in map mode, and back means "back to the list" rather than leaving
    // the screen — no separate route to land on.
    expect(screen.queryAllByTestId("city-event-row")).toHaveLength(0)
    expect(screen.getByText("Current Shows")).toBeTruthy()
    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action_name: "cityGuideShowMap",
        action_type: "tap",
        owner_type: "CityGuide",
        owner_slug: "london-united-kingdom",
      })
    )
    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: ActionType.tappedNavigationTab,
        context_module: ContextModule.cityGuideMapToggle,
        context_screen_owner_type: OwnerType.cityGuideEventList,
        context_screen_owner_slug: "london-united-kingdom",
        subject: "map",
      })
    )

    await fireEvent.press(screen.getByTestId("city-event-list-view-toggle"))

    expect(await screen.findAllByTestId("city-event-row")).toHaveLength(shows.length)
    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action_name: "cityGuideShowList" })
    )
    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: ActionType.tappedNavigationTab,
        context_module: ContextModule.cityGuideMapToggle,
        subject: "list",
      })
    )
  })

  describe("the forYou variable and its ranked list", () => {
    // The query resolves synchronously inside `renderWithRelay`, which drops the completed
    // operation from the mock environment's pending list. `execute` is a jest mock of its
    // own, so its call args still carry the variables the operation was issued with.
    const requestedVariables = (env: Awaited<ReturnType<typeof renderWithRelay>>["env"]) =>
      (env.execute as jest.Mock).mock.calls[0][0].operation.request.variables

    it("is false for the shows section when the flag is off, even when signed in", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsForYou: false })
      __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: "authenticationToken" } })

      const view = await renderWithRelay(
        {},
        { citySlug: "london-united-kingdom", section: "shows" }
      )
      await screen.findAllByText("Current Shows")

      expect(requestedVariables(view.env).forYou).toBe(false)
    })

    it("is false for the shows section when signed out, even when the flag is on", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsForYou: true })
      __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: null } })

      const view = await renderWithRelay(
        {},
        { citySlug: "london-united-kingdom", section: "shows" }
      )
      await screen.findAllByText("Current Shows")

      expect(requestedVariables(view.env).forYou).toBe(false)
    })

    it("is true for the shows section when the flag is on and the viewer is signed in", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsForYou: true })
      __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: "authenticationToken" } })

      const view = await renderWithRelay(
        {},
        { citySlug: "london-united-kingdom", section: "shows" }
      )
      await screen.findAllByText("Current Shows")

      expect(requestedVariables(view.env).forYou).toBe(true)
    })

    // Opening Soon keeps date order regardless of the flag: ranking is scoped to Current Shows.
    it("stays false for the opening section even when the flag is on and the viewer is signed in", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsForYou: true })
      __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: "authenticationToken" } })

      const view = await renderWithRelay(
        {},
        { citySlug: "london-united-kingdom", section: "opening" }
      )
      await screen.findAllByText("Opening Soon")

      expect(requestedVariables(view.env).forYou).toBe(false)
    })

    it("groups ranked shows by neighbourhood, keeping the ranked order within each, when forYou is true", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsForYou: true })
      __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: "authenticationToken" } })

      // The server's ranked order: two shows share a neighbourhood, and the one ranked first
      // doesn't come first alphabetically, so a re-sort would show up.
      const shows = [
        { name: "Tracey Emin", location: { cityGuideNeighborhood: FARRINGDON } },
        { name: "Anish Kapoor", location: { cityGuideNeighborhood: CENTRAL_LONDON } },
        { name: "Frida Kahlo", location: { cityGuideNeighborhood: FARRINGDON } },
      ]

      await renderWithRelay(
        {
          City: () => ({
            name: "London",
            neighborhoods: [FARRINGDON, CENTRAL_LONDON],
            showsConnection: { totalCount: shows.length, edges: shows.map((node) => ({ node })) },
          }),
        },
        { citySlug: "london-united-kingdom", section: "shows" }
      )

      expect(await screen.findAllByTestId("city-event-section-header")).toHaveLength(2)

      const rows = screen.getAllByTestId("city-event-row")
      const rowIndexOf = (name: string) =>
        rows.findIndex((row) => within(row).queryByText(name) !== null)

      expect(rowIndexOf("Tracey Emin")).toBeGreaterThanOrEqual(0)
      expect(rowIndexOf("Tracey Emin")).toBeLessThan(rowIndexOf("Frida Kahlo"))
    })

    it("keeps the map's neighbourhood filter pills when forYou is true", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsForYou: true })
      __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: "authenticationToken" } })

      const shows = [
        {
          name: "Frida Kahlo",
          location: { cityGuideNeighborhood: FARRINGDON, coordinates: { lat: 51.52, lng: -0.1 } },
        },
        {
          name: "Tracey Emin",
          location: {
            cityGuideNeighborhood: CENTRAL_LONDON,
            coordinates: { lat: 51.51, lng: -0.14 },
          },
        },
      ]

      await renderWithRelay(
        {
          City: () => ({
            name: "London",
            neighborhoods: [FARRINGDON, CENTRAL_LONDON],
            showsConnection: { totalCount: shows.length, edges: shows.map((node) => ({ node })) },
          }),
        },
        { citySlug: "london-united-kingdom", section: "shows" }
      )

      await fireEvent.press(await screen.findByTestId("city-event-list-view-toggle"))

      // The pills only render when more than one section has pins, so "All" means the map
      // still got the two neighbourhoods rather than a single ranked section.
      expect(await screen.findByText("All")).toBeOnTheScreen()
    })

    it("still groups by neighbourhood when forYou is false", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsForYou: false })

      const shows = [
        { name: "Frida Kahlo", location: { cityGuideNeighborhood: FARRINGDON } },
        { name: "Tracey Emin", location: { cityGuideNeighborhood: CENTRAL_LONDON } },
      ]

      await renderWithRelay(
        {
          City: () => ({
            name: "London",
            neighborhoods: [FARRINGDON, CENTRAL_LONDON],
            showsConnection: { totalCount: shows.length, edges: shows.map((node) => ({ node })) },
          }),
        },
        { citySlug: "london-united-kingdom", section: "shows" }
      )

      // Two different neighbourhoods, so two named sections rather than one flat one.
      expect(await screen.findAllByTestId("city-event-section-header")).toHaveLength(2)
      expect(screen.queryByText("For You")).toBeNull()
    })
  })

  it("hides the map toggle when nothing has valid coordinates", async () => {
    const shows = [{ name: "Frida Kahlo", location: { cityGuideNeighborhood: FARRINGDON } }]

    await renderWithRelay(
      {
        City: () => ({
          name: "London",
          neighborhoods: [FARRINGDON],
          showsConnection: { totalCount: shows.length, edges: shows.map((node) => ({ node })) },
        }),
      },
      { citySlug: "london-united-kingdom", section: "shows" }
    )

    await screen.findAllByTestId("city-event-row")

    expect(screen.queryByTestId("city-event-list-view-toggle")).toBeNull()
  })

  describe("keyword search", () => {
    const shows = [
      { name: "Frida Kahlo", location: { cityGuideNeighborhood: FARRINGDON } },
      { name: "Tracey Emin", location: { cityGuideNeighborhood: FARRINGDON } },
    ]
    const resolvers = {
      City: () => ({
        name: "London",
        neighborhoods: [FARRINGDON],
        showsConnection: { totalCount: shows.length, edges: shows.map((node) => ({ node })) },
      }),
    }

    beforeEach(() => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsSearch: true })
    })

    it("does not render the search input or filter button when the flag is off", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsSearch: false })

      await renderWithRelay(resolvers, { citySlug: "london-united-kingdom", section: "shows" })
      await waitFor(() => expect(screen.getAllByTestId("city-event-row")).toHaveLength(2))

      expect(screen.queryByTestId("city-event-list-search-input")).toBeNull()
      expect(screen.queryByTestId("city-event-list-filter-button")).toBeNull()
    })

    it("filters the shows list by keyword", async () => {
      await renderWithRelay(resolvers, { citySlug: "london-united-kingdom", section: "shows" })
      await waitFor(() => expect(screen.getAllByTestId("city-event-row")).toHaveLength(2))

      await fireEvent.changeText(screen.getByTestId("city-event-list-search-input"), "frida")

      await waitFor(() => expect(screen.getAllByTestId("city-event-row")).toHaveLength(1))
      expect(screen.getByText("Frida Kahlo")).toBeTruthy()
    })

    it("keeps the input and explains when nothing matches", async () => {
      await renderWithRelay(resolvers, { citySlug: "london-united-kingdom", section: "shows" })
      await waitFor(() => expect(screen.getAllByTestId("city-event-row")).toHaveLength(2))

      await fireEvent.changeText(screen.getByTestId("city-event-list-search-input"), "zzz")

      expect(await screen.findByText("No shows match “zzz”.")).toBeTruthy()
      expect(screen.getByTestId("city-event-list-search-input")).toBeTruthy()
    })

    it("does not render the search input or filter button for other sections", async () => {
      await renderWithRelay({}, { citySlug: "london-united-kingdom", section: "fairs" })
      await screen.findAllByText("Current Fairs")

      expect(screen.queryByTestId("city-event-list-search-input")).toBeNull()
      expect(screen.queryByTestId("city-event-list-filter-button")).toBeNull()
    })
  })

  describe("filter sheet", () => {
    const lastVariables = (env: Awaited<ReturnType<typeof renderWithRelay>>["env"]) => {
      const calls = (env.execute as jest.Mock).mock.calls
      return calls[calls.length - 1][0].operation.request.variables
    }

    beforeEach(() => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableCityGuideShowsSearch: true })
    })

    it("queries open shows, soonest first, by default when signed out", async () => {
      __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: null } })

      const view = await renderWithRelay(
        {},
        { citySlug: "london-united-kingdom", section: "shows" }
      )
      await screen.findAllByText("Current Shows")

      expect(lastVariables(view.env)).toMatchObject({
        showStatus: "RUNNING",
        sort: "START_AT_ASC",
      })
    })

    it("refetches with the chosen sort, still only open shows", async () => {
      __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: null } })

      const view = await renderWithRelay(
        {},
        { citySlug: "london-united-kingdom", section: "shows" }
      )
      await screen.findAllByText("Current Shows")

      await fireEvent.press(screen.getByTestId("city-event-list-filter-button"))
      await fireEvent.press(await screen.findByTestId("city-shows-sort-NAME_ASC"))

      await waitFor(() =>
        expect(lastVariables(view.env)).toMatchObject({ showStatus: "RUNNING", sort: "NAME_ASC" })
      )
    })
  })
})
