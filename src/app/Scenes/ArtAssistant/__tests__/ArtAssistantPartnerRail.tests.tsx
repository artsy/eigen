import { act, fireEvent, screen, waitFor } from "@testing-library/react-native"
import { ArtAssistantPartnerRailQuery } from "__generated__/ArtAssistantPartnerRailQuery.graphql"
import { ArtAssistantPartnerRail } from "app/Scenes/ArtAssistant/Components/ArtAssistantPartnerRail"
import { navigate } from "app/system/navigation/navigate"
import { getMockRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"

describe("ArtAssistantPartnerRail", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("renders partner cards", async () => {
    await renderReadyRail()

    await waitFor(() =>
      expect(screen.queryByTestId("art-assistant-partner-rail-loading")).not.toBeOnTheScreen()
    )

    expect(screen.getByTestId("art-assistant-partner-rail")).toBeOnTheScreen()
    expect(screen.getByText("Galerie Barbara Weiss")).toBeOnTheScreen()
    expect(screen.getByText("Neue Nationalgalerie")).toBeOnTheScreen()
  })

  it("keeps the order the answer chose, whatever order the server answered in", async () => {
    await renderReadyRail()

    await waitFor(() =>
      expect(screen.queryByTestId("art-assistant-partner-rail-loading")).not.toBeOnTheScreen()
    )

    // The mocked response comes back reversed, so this order can only come from the rail.
    expect(screen.getByTestId("art-assistant-partner-rail")).toHaveTextContent(
      /Galerie Barbara Weiss[\s\S]*Neue Nationalgalerie/
    )
  })

  it("renders the first city and how many other locations there are", async () => {
    await renderReadyRail()

    await waitFor(() =>
      expect(screen.queryByTestId("art-assistant-partner-rail-loading")).not.toBeOnTheScreen()
    )

    expect(screen.getByText("Berlin and 1 more location")).toBeOnTheScreen()
    expect(screen.getByText("Berlin")).toBeOnTheScreen()
  })

  it("renders the initials when the partner has no profile image", async () => {
    await renderReadyRail()

    await waitFor(() =>
      expect(screen.queryByTestId("art-assistant-partner-rail-loading")).not.toBeOnTheScreen()
    )

    expect(screen.getByText("NN")).toBeOnTheScreen()
    expect(screen.queryByText("GBW")).not.toBeOnTheScreen()
  })

  it("navigates to the partner", async () => {
    await renderReadyRail()

    await waitFor(() =>
      expect(screen.queryByTestId("art-assistant-partner-rail-loading")).not.toBeOnTheScreen()
    )

    await fireEvent.press(screen.getByText("Neue Nationalgalerie"))

    expect(navigate).toHaveBeenCalledWith(`/partner/${PARTNER_IDS[1]}`)
  })

  it("reports the tapped partner against the Art Assistant results", async () => {
    await renderReadyRail()

    await waitFor(() =>
      expect(screen.queryByTestId("art-assistant-partner-rail-loading")).not.toBeOnTheScreen()
    )

    await fireEvent.press(screen.getByText("Neue Nationalgalerie"))

    expect(mockTrackEvent).toHaveBeenCalledWith({
      action: "tappedPartnerCard",
      context_module: "artAssistantResults",
      context_screen_owner_type: "artAssistant",
      destination_screen_owner_type: "partner",
      destination_screen_owner_id: PARTNER_IDS[1],
      destination_screen_owner_slug: "neue-nationalgalerie",
      type: "thumbnail",
    })
  })

  it("renders a skeleton while the query is pending", async () => {
    await renderWithWrappers(<ArtAssistantPartnerRail partnerIDs={PARTNER_IDS} />)

    expect(screen.getByTestId("art-assistant-partner-rail-loading")).toBeOnTheScreen()
  })

  it("renders empty state for a section with no partners", async () => {
    await renderWithWrappers(<ArtAssistantPartnerRail partnerIDs={[]} />)

    expect(screen.getByText("No matching galleries or museums found.")).toBeOnTheScreen()
  })

  it("renders empty state when none of the cited partners resolve", async () => {
    const { renderWithRelay } = setupTestWrapper<ArtAssistantPartnerRailQuery>({
      Component: () => <ArtAssistantPartnerRail partnerIDs={PARTNER_IDS} />,
    })

    await renderWithRelay({ Query: () => ({ partnersConnection: { edges: [] } }) })

    await waitFor(() =>
      expect(screen.queryByTestId("art-assistant-partner-rail-loading")).not.toBeOnTheScreen()
    )

    expect(screen.getByText("No matching galleries or museums found.")).toBeOnTheScreen()
  })

  it("renders an error state when the query fails", async () => {
    await renderWithWrappers(<ArtAssistantPartnerRail partnerIDs={PARTNER_IDS} />)

    await act(() => {
      getMockRelayEnvironment().mock.rejectMostRecentOperation(new Error("Partners unavailable"))
    })

    expect(
      await screen.findByText("Gallery and museum suggestions are unavailable.")
    ).toBeOnTheScreen()
  })
})

const renderReadyRail = () => {
  const { renderWithRelay } = setupTestWrapper<ArtAssistantPartnerRailQuery>({
    Component: () => <ArtAssistantPartnerRail partnerIDs={PARTNER_IDS} />,
  })

  // Deliberately reversed: the rail, not Gravity, owns the display order.
  return renderWithRelay({ Query: () => mockResponse })
}

const PARTNER_IDS = ["partner-id-1", "partner-id-2"]

const partnerNode = ({
  internalID,
  name,
  slug,
  initials,
  cities,
  imageURL,
}: {
  internalID: string
  name: string
  slug: string
  initials: string
  cities: string[]
  imageURL: string | null
}) => ({
  id: `relay-${internalID}`,
  internalID,
  slug,
  name,
  initials,
  locationsConnection: { edges: cities.map((city) => ({ node: { city } })) },
  profile: {
    id: `relay-profile-${internalID}`,
    internalID: `profile-${internalID}`,
    isFollowed: false,
    image: imageURL ? { url: imageURL } : null,
  },
})

const mockResponse = {
  partnersConnection: {
    edges: [
      {
        node: partnerNode({
          internalID: PARTNER_IDS[1],
          name: "Neue Nationalgalerie",
          slug: "neue-nationalgalerie",
          initials: "NN",
          cities: ["Berlin"],
          imageURL: null,
        }),
      },
      {
        node: partnerNode({
          internalID: PARTNER_IDS[0],
          name: "Galerie Barbara Weiss",
          slug: "galerie-barbara-weiss",
          initials: "GBW",
          cities: ["Berlin", "New York"],
          imageURL: "https://example.com/galerie-barbara-weiss.jpg",
        }),
      },
    ],
  },
}
