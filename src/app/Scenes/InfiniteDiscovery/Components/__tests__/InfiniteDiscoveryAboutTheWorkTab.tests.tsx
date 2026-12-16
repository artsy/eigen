import { fireEvent, screen, within } from "@testing-library/react-native"
import { InfiniteDiscoveryAboutTheWorkTabTestQuery } from "__generated__/InfiniteDiscoveryAboutTheWorkTabTestQuery.graphql"
import { AboutTheWorkTab } from "app/Scenes/InfiniteDiscovery/Components/InfiniteDiscoveryAboutTheWorkTab"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { Schema } from "app/utils/track"
import { Suspense } from "react"
import { Platform, Text } from "react-native"
import { graphql } from "react-relay"

describe("AboutTheWorkTab", () => {
  const { renderWithRelay } = setupTestWrapper<InfiniteDiscoveryAboutTheWorkTabTestQuery>({
    Component: ({ artwork, me }: any) => {
      return (
        <Suspense fallback={<Text>Loading...</Text>}>
          <AboutTheWorkTab artwork={artwork} me={me} />
        </Suspense>
      )
    },
    query: graphql`
      query InfiniteDiscoveryAboutTheWorkTabTestQuery @relay_test_operation {
        artwork(id: "artwork-id") {
          ...InfiniteDiscoveryAboutTheWorkTab_artwork
        }
        me {
          ...MyProfileEditModal_me
          ...useSendInquiry_me
        }
      }
    `,
    preloaded: true,
  })

  it("renders all artwork details when available", async () => {
    const { mockResolveLastOperation } = await renderWithRelay()

    await mockResolveLastOperation({ Artwork: () => artwork })

    expect(screen.getByText("Oil on canvas")).toBeOnTheScreen()
    expect(screen.getByText("20 × 24 in | 50.8 × 61 cm")).toBeOnTheScreen()
    expect(screen.getByText("Unique")).toBeOnTheScreen()
    expect(screen.getByText("Painting")).toBeOnTheScreen()
    expect(screen.getByText("Excellent condition")).toBeOnTheScreen()
    expect(screen.getByText("Signed and dated lower right")).toBeOnTheScreen()
    expect(screen.getByText("Includes gallery certificate")).toBeOnTheScreen()
    expect(screen.getByText("Test Publisher")).toBeOnTheScreen()
    expect(screen.getByText("Frame included")).toBeOnTheScreen()
  })

  it("renders certificate of authenticity section when available", async () => {
    const { mockResolveLastOperation } = await renderWithRelay()

    await mockResolveLastOperation({ Artwork: () => artwork })

    const container = await screen.findByTestId("authenticity-certificate")
    expect(within(container).getByText("Includes a")).toBeOnTheScreen()
    expect(within(container).getByText("Certificate of Authenticity")).toBeOnTheScreen()
  })

  it("does not render optional fields when data is missing", async () => {
    const { mockResolveLastOperation } = await renderWithRelay()

    await mockResolveLastOperation({
      Artwork: () => ({
        ...artwork,
        hasCertificateOfAuthenticity: false,
        condition: null,
        signatureInfo: null,
        publisher: null,
      }),
    })

    expect(screen.getByText("Oil on canvas")).toBeOnTheScreen()
    expect(screen.queryByTestId("authenticity-certificate")).not.toBeOnTheScreen()
    expect(screen.queryByText("Condition")).not.toBeOnTheScreen()
    expect(screen.queryByText("Signature")).not.toBeOnTheScreen()
    expect(screen.queryByText("Publisher")).not.toBeOnTheScreen()
  })

  it("shows frame not included when isFramed is false", async () => {
    const { mockResolveLastOperation } = await renderWithRelay()

    await mockResolveLastOperation({ Artwork: () => ({ ...artwork, isFramed: false }) })

    expect(screen.getByText("Frame not included")).toBeOnTheScreen()
  })

  describe("framed dimensions", () => {
    it("shows framed dimensions when data is available", async () => {
      const { mockResolveLastOperation } = await renderWithRelay()

      await mockResolveLastOperation({
        Artwork: () => ({ ...artwork, framedDimensions: { in: "24 × 28 in", cm: "61 × 71.1 cm" } }),
      })

      expect(screen.getByText("20 × 24 in | 50.8 × 61 cm")).toBeOnTheScreen()
      expect(screen.getByText("24 × 28 in | 61 × 71.1 cm")).toBeOnTheScreen()
    })

    it("does not show framed dimensions section when framed dimensions data is missing", async () => {
      const { mockResolveLastOperation } = await renderWithRelay()

      await mockResolveLastOperation({
        Artwork: () => ({ ...artwork, framedDimensions: null }),
      })

      expect(screen.getByText("20 × 24 in | 50.8 × 61 cm")).toBeOnTheScreen()
      expect(screen.queryByText("Framed Dimensions")).not.toBeOnTheScreen()
    })
  })

  describe("classification and authenticity section", () => {
    it("shows attribution class when available", async () => {
      const { mockResolveLastOperation } = await renderWithRelay()
      await mockResolveLastOperation({ Artwork: () => artwork })

      const container = await screen.findByTestId("attribution")
      expect(within(container).getByText("This is a")).toBeOnTheScreen()
      expect(within(container).getByText("unique work")).toBeOnTheScreen()
    })

    it("shows certificate icon when work has certificate and is not biddable", async () => {
      const { mockResolveLastOperation } = await renderWithRelay()
      await mockResolveLastOperation({ Artwork: () => artwork })

      expect(screen.getByTestId("certificate-icon")).toBeOnTheScreen()
    })

    it("does not show certificate icon for biddable works", async () => {
      await renderWithRelay({ Artwork: () => ({ ...artwork, isBiddable: true }) })

      expect(screen.queryByTestId("certificate-icon")).not.toBeOnTheScreen()
    })
  })

  describe("artist follow tracking", () => {
    it("tracks the artwork's context when an artist is followed", async () => {
      const { mockResolveLastOperation } = await renderWithRelay()

      await mockResolveLastOperation({
        Artwork: () => ({ ...artwork, internalID: "artwork-internal-id", slug: "artwork-slug" }),
        Artist: () => ({
          internalID: "artist-internal-id",
          slug: "test-artist",
          isFollowed: false,
        }),
      })

      await fireEvent.press(screen.getByText("Follow"))

      await mockResolveLastOperation({
        Artist: () => ({ isFollowed: true }),
      })

      expect(mockTrackEvent).toHaveBeenCalledWith({
        action_name: Schema.ActionNames.ArtistFollow,
        action_type: Schema.ActionTypes.Success,
        owner_id: "artist-internal-id",
        owner_slug: "test-artist",
        owner_type: Schema.OwnerEntityTypes.Artist,
        context_module: "infiniteDiscoveryDrawer",
        context_screen_owner_id: "artwork-internal-id",
        context_screen_owner_slug: "artwork-slug",
      })
    })
  })

  describe("scrolling inside the bottom sheet", () => {
    const originalPlatform = Platform.OS

    afterEach(() => {
      Platform.OS = originalPlatform
    })

    it("on Android, renders the details in a BottomSheetScrollView padded for the sticky footer", async () => {
      Platform.OS = "android"
      const { mockResolveLastOperation } = await renderWithRelay()

      await mockResolveLastOperation({ Artwork: () => artwork })

      const scrollView = screen.getByTestId("about-the-work-scroll-view")
      expect(scrollView).toHaveProp("enableFooterMarginAdjustment", true)
      expect(within(scrollView).getByText("Gallery")).toBeOnTheScreen()
      expect(within(scrollView).getByText("Questions about this piece?")).toBeOnTheScreen()
    })

    it("on iOS, keeps the tab's own scroll view", async () => {
      Platform.OS = "ios"
      const { mockResolveLastOperation } = await renderWithRelay()

      await mockResolveLastOperation({ Artwork: () => artwork })

      expect(screen.getByText("Gallery")).toBeOnTheScreen()
      expect(screen.queryByTestId("about-the-work-scroll-view")).not.toBeOnTheScreen()
    })
  })
})

const artwork = {
  collectorSignals: {},
  medium: "Oil on canvas",
  dimensions: {
    in: "20 × 24 in",
    cm: "50.8 × 61 cm",
  },
  attributionClass: {
    name: "Unique",
    shortArrayDescription: ["This is a", "unique work"],
  },
  mediumType: {
    name: "Painting",
  },
  condition: {
    displayText: "Excellent condition",
  },
  signatureInfo: {
    details: "Signed and dated lower right",
  },
  certificateOfAuthenticity: {
    details: "Includes gallery certificate",
  },
  publisher: "Test Publisher",
  isFramed: true,
  hasCertificateOfAuthenticity: true,
  isBiddable: false,
  artists: [
    {
      slug: "test-artist",
    },
  ],
  partner: {
    name: "Test Gallery",
    profile: {
      icon: {
        url: "https://example.com/image.jpg",
      },
    },
  },
}
