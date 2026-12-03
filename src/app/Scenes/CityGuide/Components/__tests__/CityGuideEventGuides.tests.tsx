import { fireEvent, screen } from "@testing-library/react-native"
import { CityGuideEventGuidesTestQuery } from "__generated__/CityGuideEventGuidesTestQuery.graphql"
import { CityGuideEventGuides } from "app/Scenes/CityGuide/Components/CityGuideEventGuides"
import { navigate } from "app/system/navigation/navigate"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

// palette-mobile's Image puts `testID` on a wrapping Flex and `src`/`style` on an inner
// FastImage. Swap in RN's Image so the testID, `src` and `style` live on one element.
jest.mock("@artsy/palette-mobile", () => ({
  ...jest.requireActual("@artsy/palette-mobile"),
  Image: require("react-native").Image,
}))

const mockOnboarding = jest.fn()

jest.mock("app/Components/ProgressiveOnboarding/ProgressiveOnboardingCityGuide", () => ({
  ProgressiveOnboardingCityGuide: (props: any) => {
    mockOnboarding(props)
    return props.children
  },
}))

describe("CityGuideEventGuides", () => {
  beforeEach(() => {
    mockOnboarding.mockClear()
  })

  const { renderWithRelay } = setupTestWrapper<CityGuideEventGuidesTestQuery, { citySlug: string }>(
    {
      // The fragment is spread at the query root, so the component receives the whole query
      // response as its `query` prop, the same object relay handed the test renderer.
      Component: (props: any) => <CityGuideEventGuides {...props} query={props} />,
      query: graphql`
        query CityGuideEventGuidesTestQuery($citySlug: String!, $first: Int!)
        @relay_test_operation {
          ...CityGuideEventGuides_query @arguments(citySlug: $citySlug, first: $first)
        }
      `,
      variables: { citySlug: "london-united-kingdom", first: 10 },
    }
  )
  const props = { citySlug: "london-united-kingdom" }

  const itinerary = (
    slug: string | null,
    name: string,
    { featured = false, visibility = "PUBLIC" } = {}
  ) => ({
    internalID: `id-for-${name}`,
    slug,
    title: name,
    subtitle: `${name} subtitle`,
    authorName: "Casey Lesser",
    featured,
    visibility,
    heroImage: {
      url: "https://example.com/hero-240.jpg",
      featuredUrl: "https://example.com/hero-1024.jpg",
    },
  })

  const connection = (nodes: object[]) => ({
    ItinerariesConnection: () => ({ edges: nodes.map((node) => ({ node })) }),
  })

  const guides = (count: number, options?: { featured?: boolean }) =>
    Array.from({ length: count }, (_, index) =>
      itinerary(`guide-${index + 1}`, `Guide ${index + 1}`, {
        featured: !!options?.featured && index === count - 1,
      })
    )

  it("shows the onboarding popover in the light variant on the black section", async () => {
    await renderWithRelay(connection(guides(2)), props)

    await screen.findByText("City Guides")

    expect(mockOnboarding).toHaveBeenCalledWith(expect.objectContaining({ variant: "light" }))
  })

  it("opens the city’s curated guides when the section title is tapped", async () => {
    await renderWithRelay(connection(guides(5)), props)

    expect(await screen.findByText("City Guides")).toBeOnTheScreen()
    await fireEvent.press(screen.getByTestId("touchable-wrapper"))
    expect(navigate).toHaveBeenCalledWith("/city-guide/london-united-kingdom/curated-guides")
    expect(mockTrackEvent).toHaveBeenCalledWith({
      action: "tappedExploreGroup",
      context_module: "cityGuideCard",
      context_screen_owner_type: "cityGuide",
      context_screen_owner_slug: "london-united-kingdom",
      destination_screen_owner_type: "cityGuideCuratedGuides",
      destination_path: "/city-guide/london-united-kingdom/curated-guides",
      type: "viewAll",
    })
  })

  it("leaves the section title untappable with 4 or fewer guides", async () => {
    await renderWithRelay(connection(guides(4)), props)

    expect(await screen.findByText("City Guides")).toBeOnTheScreen()
    expect(screen.queryByTestId("touchable-wrapper")).not.toBeOnTheScreen()
    expect(screen.getAllByTestId("event-guide-row")).toHaveLength(4)
  })

  it("shows at most 4 guides", async () => {
    await renderWithRelay(connection(guides(6)), props)

    expect(await screen.findAllByTestId("event-guide-row")).toHaveLength(4)
    expect(screen.queryByText("Guide 5")).not.toBeOnTheScreen()
  })

  it("counts the featured guide toward the 4, even when it came back last", async () => {
    await renderWithRelay(connection(guides(6, { featured: true })), props)

    expect(await screen.findByTestId("event-guide-featured")).toBeOnTheScreen()
    expect(screen.getAllByTestId("event-guide-row")).toHaveLength(3)
    expect(screen.getByText("Guide 6")).toBeOnTheScreen()
  })

  it("renders the city's curated guides", async () => {
    await renderWithRelay(
      connection([
        itinerary("chill-vibes-only", "Chill Vibes Only"),
        itinerary("36-hours-in-london", "36 Hours in London"),
      ]),
      props
    )

    expect(await screen.findByText("Chill Vibes Only")).toBeOnTheScreen()
    expect(screen.getByText("36 Hours in London")).toBeOnTheScreen()
    expect(screen.getAllByText("By Casey Lesser")).toHaveLength(2)
  })

  it("hides a draft guide the requesting editor authored", async () => {
    await renderWithRelay(
      connection([
        itinerary("chill-vibes-only", "Chill Vibes Only"),
        itinerary(null, "Editor's Private Draft", { visibility: "PRIVATE" }),
        itinerary(null, "Editor's Unlisted Draft", { visibility: "UNLISTED" }),
      ]),
      props
    )

    expect(await screen.findByText("Chill Vibes Only")).toBeOnTheScreen()
    expect(screen.queryByText("Editor's Private Draft")).not.toBeOnTheScreen()
    expect(screen.queryByText("Editor's Unlisted Draft")).not.toBeOnTheScreen()
  })

  it("renders nothing when every guide is an unpublished draft", async () => {
    await renderWithRelay(
      connection([itinerary(null, "Editor's Private Draft", { visibility: "PRIVATE" })]),
      props
    )

    expect(screen.queryByTestId("city-guides-list")).not.toBeOnTheScreen()
    expect(screen.queryByText("City Guides")).not.toBeOnTheScreen()
  })

  it("shows a guide's subtitle above its author", async () => {
    const withoutSubtitle = itinerary("36-hours-in-london", "36 Hours in London")

    await renderWithRelay(
      connection([
        itinerary("chill-vibes-only", "Chill Vibes Only"),
        { ...withoutSubtitle, subtitle: null },
      ]),
      props
    )

    expect(await screen.findByText("Chill Vibes Only subtitle")).toBeOnTheScreen()
    expect(screen.queryByText("36 Hours in London subtitle")).not.toBeOnTheScreen()
  })

  it("drops the byline for a guide with no author", async () => {
    const anonymous = itinerary("36-hours-in-london", "36 Hours in London")

    await renderWithRelay(
      connection([
        itinerary("chill-vibes-only", "Chill Vibes Only"),
        { ...anonymous, authorName: "" },
      ]),
      props
    )

    await screen.findByText("36 Hours in London")

    expect(screen.getAllByText("By Casey Lesser")).toHaveLength(1)
  })

  it("navigates to the itinerary when a guide is tapped", async () => {
    await renderWithRelay(
      connection([
        itinerary("chill-vibes-only", "Chill Vibes Only"),
        itinerary("36-hours-in-london", "36 Hours in London"),
      ]),
      props
    )

    await fireEvent.press((await screen.findAllByTestId("event-guide-row"))[0])

    expect(navigate).toHaveBeenCalledWith(
      "/city-guide/london-united-kingdom/itinerary/chill-vibes-only"
    )
  })

  it("tracks the tap on a guide row", async () => {
    await renderWithRelay(
      connection([
        itinerary("chill-vibes-only", "Chill Vibes Only"),
        itinerary("36-hours-in-london", "36 Hours in London"),
      ]),
      props
    )

    await fireEvent.press((await screen.findAllByTestId("event-guide-row"))[0])

    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "tappedExploreGroup",
        context_module: "cityGuideCard",
        context_screen_owner_type: "cityGuide",
        context_screen_owner_slug: "london-united-kingdom",
        destination_screen_owner_type: "cityGuideGuide",
        destination_screen_owner_id: "id-for-Chill Vibes Only",
        destination_screen_owner_slug: "chill-vibes-only",
      })
    )
  })

  // A curated guide is published and so has a slug, but an unpublished one still has to be
  // reachable rather than linking nowhere.
  it("addresses an itinerary with no slug by its id", async () => {
    await renderWithRelay(
      connection([
        itinerary(null, "Unpublished Guide"),
        itinerary("36-hours-in-london", "36 Hours in London"),
      ]),
      props
    )

    await fireEvent.press((await screen.findAllByTestId("event-guide-row"))[0])

    expect(navigate).toHaveBeenCalledWith(
      "/city-guide/london-united-kingdom/itinerary/id-for-Unpublished Guide"
    )
  })

  it("shows a placeholder when a guide has no hero image", async () => {
    await renderWithRelay(
      connection([
        { ...itinerary("chill-vibes-only", "Chill Vibes Only"), heroImage: null },
        { ...itinerary("36-hours-in-london", "36 Hours in London"), heroImage: null },
      ]),
      props
    )

    expect(await screen.findAllByTestId("event-guide-no-image")).toHaveLength(2)
    expect(screen.queryByTestId("event-guide-image")).not.toBeOnTheScreen()
    expect(screen.getByText("Chill Vibes Only")).toBeOnTheScreen()
  })

  it("renders nothing for a city with no curated guides", async () => {
    await renderWithRelay(connection([]), props)

    // Nothing to await: the section renders null, so assert the tree never gains the list.
    expect(screen.queryByTestId("city-guides-list")).not.toBeOnTheScreen()
    expect(screen.queryByText("City Guides")).not.toBeOnTheScreen()
  })

  describe("the featured guide", () => {
    it("leads the section whatever position it came back in", async () => {
      await renderWithRelay(
        connection([
          itinerary("chill-vibes-only", "Chill Vibes Only"),
          itinerary("36-hours-in-london", "36 Hours in London", { featured: true }),
        ]),
        props
      )

      const featured = await screen.findByTestId("event-guide-featured")

      expect(screen.getByTestId("event-guide-featured-image")).toHaveProp(
        "src",
        "https://example.com/hero-1024.jpg"
      )
      // The flagged guide is the only one opened up; the other stays a plain row.
      expect(screen.getAllByTestId("event-guide-row")).toHaveLength(1)

      await fireEvent.press(featured)

      expect(navigate).toHaveBeenCalledWith(
        "/city-guide/london-united-kingdom/itinerary/36-hours-in-london"
      )
    })

    it("falls back to a placeholder with no hero image", async () => {
      await renderWithRelay(
        connection([
          {
            ...itinerary("chill-vibes-only", "Chill Vibes Only", { featured: true }),
            heroImage: null,
          },
        ]),
        props
      )

      expect(await screen.findByTestId("event-guide-featured-no-image")).toBeOnTheScreen()
      expect(screen.queryByTestId("event-guide-featured-image")).not.toBeOnTheScreen()
      expect(screen.getByText("Chill Vibes Only")).toBeOnTheScreen()
    })

    // Nothing is promoted by position alone: with no flag and more than one guide, the
    // section is all plain rows.
    it("is absent when no guide is flagged", async () => {
      await renderWithRelay(
        connection([
          itinerary("chill-vibes-only", "Chill Vibes Only"),
          itinerary("36-hours-in-london", "36 Hours in London"),
        ]),
        props
      )

      expect(await screen.findAllByTestId("event-guide-row")).toHaveLength(2)
      expect(screen.queryByTestId("event-guide-featured")).not.toBeOnTheScreen()
    })

    // A city with a single guide always leads with it, flagged or not, so the section
    // never looks like it's missing a lead item.
    it("promotes a lone unflagged guide", async () => {
      await renderWithRelay(connection([itinerary("chill-vibes-only", "Chill Vibes Only")]), props)

      expect(await screen.findByTestId("event-guide-featured")).toBeOnTheScreen()
      expect(screen.queryByTestId("event-guide-row")).not.toBeOnTheScreen()
    })
  })
})
