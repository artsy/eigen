import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native"
import { ArtworkScreen } from "app/Scenes/Artwork/Artwork"
import {
  ArtworkFromLiveAuctionRegistrationClosed,
  ArtworkFromLiveAuctionRegistrationOpen,
  NotRegisteredToBid,
  RegisteredBidder,
} from "app/__fixtures__/ArtworkBidAction"
import { ArtworkFixture } from "app/__fixtures__/ArtworkFixture"

import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { goBack, navigate, navigationEvents } from "app/system/navigation/navigate"
import { getMockRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { flushPromiseQueue } from "app/utils/tests/flushPromiseQueue"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { resolveMostRecentRelayOperation } from "app/utils/tests/resolveMostRecentRelayOperation"
import { merge } from "lodash"
import { useState } from "react"
import { RefreshControl } from "react-native"
import { createMockEnvironment } from "relay-test-utils"

jest.mock("app/Components/Bidding/Context/TimeOffsetProvider", () => {
  class TimeOffsetProvider extends require("react").Component {
    static childContextTypes = {
      timeOffsetInMilliSeconds: () => true,
    }

    getChildContext() {
      return {
        timeOffsetInMilliSeconds: 0,
      }
    }

    render() {
      // eslint-disable-next-line testing-library/no-node-access
      return this.props.children
    }
  }
  return { TimeOffsetProvider }
})

jest.mock("app/utils/runAfterInteractions", () => ({
  runAfterInteractions: jest.fn((callback) => callback()),
}))

let callback: ([...args]: any) => void
jest.mock("app/utils/useWebViewEvent", () => ({
  useSetWebViewCallback: (_: string, cb: ([...args]: any) => void) => {
    callback = cb
    return jest.fn()
  },
}))

describe("Artwork", () => {
  let environment: ReturnType<typeof createMockEnvironment>

  const TestRenderer = ({ isVisible = true }) => (
    <ArtworkScreen
      isVisible={isVisible}
      artworkID="ignored"
      environment={environment}
      tracking={{ trackEvent: jest.fn() } as any}
    />
  )

  beforeEach(() => {
    environment = getMockRelayEnvironment()
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableAuctionHeaderAlertCTA: false })
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it("renders above the fold content before the full query has been resolved", async () => {
    await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

    // ArtworkAboveTheFoldQuery
    await resolveMostRecentRelayOperation(environment, {
      Artwork: () => ({ figures: [mockImageFigure], isForSale: true, isSold: false }),
    })

    await flushPromiseQueue()
    expect(screen.getByLabelText("Image Carousel")).toBeOnTheScreen()
    expect(screen.getByLabelText("Artwork Details")).toBeOnTheScreen()
    expect(screen.getByLabelText("Sticky bottom commercial section")).toBeOnTheScreen()
    expect(screen.getByTestId("below-the-fold-placeholder-loading-indicator")).toBeOnTheScreen()
  })

  describe("in two columns", () => {
    let useScreenDimensionsSpy: jest.SpyInstance

    const setWindow = (width: number, height: number) => {
      useScreenDimensionsSpy.mockReturnValue({
        width,
        height,
        orientation: width > height ? "landscape" : "portrait",
        safeAreaInsets: { top: 0, right: 0, bottom: 0, left: 0 },
      })
    }

    const setFlag = (isEnabled: boolean) => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableArtworkTwoColumns: isEnabled })
    }

    const layoutPicture = () =>
      fireEvent(screen.getByTestId("artwork-media-column-picture"), "layout", {
        nativeEvent: { layout: { x: 0, y: 0, width: 475, height: 440 } },
      })

    const renderArtwork = async (figures: any[] = [mockImageFigure]) => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })
      await resolveMostRecentRelayOperation(environment, {
        // the query asks for the figures twice, the second time as images
        Artwork: () => ({ figures, images: figures, isForSale: true, isSold: false }),
      })
      await flushPromiseQueue()
    }

    beforeEach(() => {
      useScreenDimensionsSpy = jest.spyOn(
        jest.requireMock("app/utils/hooks"),
        "useScreenDimensions"
      )
      setWindow(951, 669)
      setFlag(true)
    })

    afterEach(() => {
      useScreenDimensionsSpy.mockRestore()
    })

    it("puts the picture next to the page when the window has room for two phone pages", async () => {
      await renderArtwork()
      await layoutPicture()

      const mediaColumn = within(screen.getByTestId("artwork-media-column"))
      expect(mediaColumn.getByLabelText("Image Carousel")).toBeOnTheScreen()
      expect(mediaColumn.getByText("Share")).toBeOnTheScreen()
      expect(mediaColumn.queryByLabelText("Artwork Details")).not.toBeOnTheScreen()
      expect(screen.getByLabelText("Artwork Details")).toBeOnTheScreen()
      expect(screen.getAllByText("Share")).toHaveLength(1)
    })

    it.each([
      ["is too narrow", 700, 400],
      ["is taller than it is wide", 834, 1210],
      ["is square", 800, 800],
    ])("keeps one column when the window %s", async (_, width, height) => {
      setWindow(width, height)
      await renderArtwork()

      expect(screen.queryByTestId("artwork-media-column")).not.toBeOnTheScreen()
      expect(screen.getByLabelText("Image Carousel")).toBeOnTheScreen()
    })

    it("keeps one column when the feature flag is off", async () => {
      setFlag(false)
      await renderArtwork()

      expect(screen.queryByTestId("artwork-media-column")).not.toBeOnTheScreen()
      expect(screen.getByLabelText("Image Carousel")).toBeOnTheScreen()
    })

    it("stays on the same picture when the layout changes", async () => {
      setFlag(false)
      await renderArtwork([mockZoomableFigure, mockZoomableFigure, mockZoomableFigure])
      expect(screen.getByLabelText("Image Carousel")).toHaveProp("initialScrollIndex", 0)

      await fireEvent.scroll(screen.getByLabelText("Image Carousel"), {
        nativeEvent: { contentOffset: { x: 951, y: 0 } },
      })
      await act(() => setFlag(true))
      await layoutPicture()

      expect(screen.getByTestId("artwork-media-column")).toBeOnTheScreen()
      expect(screen.getByLabelText("Image Carousel")).toHaveProp("initialScrollIndex", 1)
    })

    it("asks for the picture at the size it is shown", async () => {
      await renderArtwork([{ ...mockImageFigure, resized: { src: "https://example.com/590.jpg" } }])
      await layoutPicture()

      // half of the 951 points wide window, at the 2 pixels per point tests run with
      const [picture] = screen.getByLabelText("Image Carousel").props.data
      expect(picture.resized.src).toContain("&width=951")
    })

    it("waits for the full screen picture to close before it changes the layout", async () => {
      setFlag(false)
      await renderArtwork([mockZoomableFigure])
      await fireEvent.press(screen.getByLabelText("Image with Loading State"))
      await act(() => setFlag(true))

      expect(screen.queryByTestId("artwork-media-column")).not.toBeOnTheScreen()
    })
  })

  it("renders all content after the full query has been resolved", async () => {
    await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

    // ArtworkAboveTheFoldQuery
    await resolveMostRecentRelayOperation(environment, {
      Artwork: () => ({
        isUnlisted: false,
        figures: [mockImageFigure],
        collectorSignals: {
          runningShow: {
            name: "Art Basel",
            href: "/show/art-basel",
            startAt: "2021-06-17T00:00:00+00:00",
            endAt: "2021-06-20T00:00:00+00:00",
          },
        },
      }),
    })
    // ArtworkMarkAsRecentlyViewedQuery
    await resolveMostRecentRelayOperation(environment)
    // ArtworkBelowTheFoldQuery
    await resolveMostRecentRelayOperation(environment, {
      Artwork: () => ({
        isUnlisted: false,
      }),
    })

    await flushPromiseQueue()

    expect(screen.getByLabelText("Image Carousel")).toBeOnTheScreen()
    expect(screen.getByLabelText("Artwork Details")).toBeOnTheScreen()
    expect(
      screen.queryByTestId("below-the-fold-placeholder-loading-indicator")
    ).not.toBeOnTheScreen()
    // ArtworkHistory
    expect(screen.getByText("Bibliography")).toBeOnTheScreen()
  })

  describe("artist series components", () => {
    it("renders when there are artist series to show", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          collectorSignals: null,
        }),
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork() {
          return {
            isUnlisted: false,
            artist: {
              biographyBlurb: null,
              artistSeriesConnection: {
                totalCount: 5,
              },
            },
            // Hide some other sections
            // otherwise arties series components will not be found
            sale: null,
            partner: null,
            context: null,
          }
        },
      })

      await flushPromiseQueue()

      // ArtistSeriesMoreSeries
      expect(screen.getByText("Series from this artist")).toBeOnTheScreen()
      // ArtworksInSeriesRail
      expect(screen.getByText(/^More from this series$/i)).toBeOnTheScreen()
    })

    it("does not render when there are no artist series to show", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          artist: {
            artistSeriesConnection: {
              totalCount: 0,
            },
          },
          artistSeriesConnection: {
            edges: [],
          },
          // Hide some other sections
          // otherwise arties series components will not be found
          sale: null,
          partner: null,
          context: null,
        }),
      })

      await flushPromiseQueue()

      // ArtistSeriesMoreSeries
      expect(screen.queryByText("Series from this artist")).not.toBeOnTheScreen()
      // ArtworksInSeriesRail
      expect(screen.queryByText(/^More from this series$/i)).not.toBeOnTheScreen()
    })

    it("tracks a click to an artist series item", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork() {
          return {
            isUnlisted: false,
            internalID: "artwork123",
            collectorSignals: null,
          }
        },
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork() {
          return {
            isUnlisted: false,
            slug: "my-cool-artwork",
            internalID: "artwork123",
            isEligibleForArtsyGuarantee: false,
            artist: {
              artistSeriesConnection: {
                totalCount: 5,
                edges: [
                  {
                    node: {
                      slug: "yayoi-kusama-other-fruits",
                      internalID: "abc123",
                      title: "Other Fruits",
                      featured: false,
                      artworksCountMessage: "22 available",
                      image: {
                        url: "https://www.images.net/fruits",
                      },
                    },
                  },
                ],
              },
            },
            // Hide some other sections
            // otherwise arties series components will not be found
            sale: null,
            partner: null,
            context: null,
          }
        },
      })

      await flushPromiseQueue()

      const artistSeriesButton = screen.getByLabelText("Artist Series List Item")

      await fireEvent.press(artistSeriesButton)

      expect(mockTrackEvent).toHaveBeenCalledWith({
        action: "tappedArtistSeriesGroup",
        context_module: "moreSeriesByThisArtist",
        context_screen_owner_id: "artwork123",
        context_screen_owner_slug: "my-cool-artwork",
        context_screen_owner_type: "artwork",
        destination_screen_owner_id: "abc123",
        destination_screen_owner_slug: "yayoi-kusama-other-fruits",
        destination_screen_owner_type: "artistSeries",
        horizontal_slide_position: 0,
        curation_boost: false,
        type: "thumbnail",
      })
    })
  })

  it("renders the ArtworkDetails component when conditionDescription is null but canRequestLotConditionsReport is true", async () => {
    await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

    // ArtworkAboveTheFoldQuery
    await resolveMostRecentRelayOperation(environment)
    // ArtworkMarkAsRecentlyViewedQuery
    await resolveMostRecentRelayOperation(environment)
    // ArtworkBelowTheFoldQuery
    await resolveMostRecentRelayOperation(environment, {
      Artwork() {
        return {
          category: null,
          canRequestLotConditionsReport: true,
          conditionDescription: null,
          signature: null,
          signatureInfo: null,
          certificateOfAuthenticity: null,
          framed: null,
          series: null,
          publisher: null,
          manufacturer: null,
          image_rights: null,
        }
      },
    })

    await flushPromiseQueue()

    expect(screen.getByLabelText("Artwork Details")).toBeOnTheScreen()
  })

  it("updates the above-the-fold content on re-appear", async () => {
    await renderWithWrappers(<TestRenderer />)

    // ArtworkAboveTheFoldQuery
    await resolveMostRecentRelayOperation(environment, {
      Artwork() {
        return { slug: "my-special-artwork", sale: null }
      },
    })

    await flushPromiseQueue()

    // Artwork received the above-the-fold slug and marks it as recently viewed
    expect(environment.mock.getMostRecentOperation()).toMatchObject({
      request: {
        node: {
          operation: {
            name: "ArtworkMarkAsRecentlyViewedQuery",
          },
        },
        variables: {
          input: {
            artwork_id: "my-special-artwork",
          },
        },
      },
    })

    // ArtworkMarkAsRecentlyViewedQuery
    await resolveMostRecentRelayOperation(environment)

    // ArtworkBelowTheFoldQuery
    await resolveMostRecentRelayOperation(environment, {
      Artwork() {
        return { slug: "my-special-artwork", sale: null }
      },
    })

    navigationEvents.emit("modalDismissed")

    await flushPromiseQueue()

    // The page stays on screen while the refetch runs, instead of the loading skeleton
    expect(screen.getByLabelText("Artwork Details")).toBeOnTheScreen()

    // ArtworkRefetchQuery
    await resolveMostRecentRelayOperation(environment, {
      Artwork() {
        return { slug: "completely-different-slug", sale: null }
      },
    })

    await screen.rerender(<TestRenderer isVisible={false} />)
    await screen.rerender(<TestRenderer isVisible />)

    // Artwork received the refetched above-the-fold slug and marks it as recently viewed
    expect(environment.mock.getMostRecentOperation()).toMatchObject({
      request: {
        node: {
          operation: {
            name: "ArtworkMarkAsRecentlyViewedQuery",
          },
        },
        variables: {
          input: {
            artwork_id: "completely-different-slug",
          },
        },
      },
    })

    // ArtworkMarkAsRecentlyViewedQuery
    await resolveMostRecentRelayOperation(environment)
  })

  describe("when the screen regains focus, e.g. after closing the checkout", () => {
    let setFocused: (focused: boolean) => void = () => undefined
    let useIsFocusedSpy: jest.SpyInstance

    beforeEach(() => {
      useIsFocusedSpy = jest
        .spyOn(jest.requireMock("@react-navigation/native"), "useIsFocused")
        .mockImplementation(() => {
          const [focused, setFocusedState] = useState(true)
          setFocused = setFocusedState
          return focused
        })
    })

    afterEach(() => {
      useIsFocusedSpy.mockRestore()
    })

    const renderArtwork = async (artwork: Record<string, unknown>) => {
      await renderWithWrappers(<TestRenderer />)

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          internalID: "artwork-internal-id",
          isSold: false,
          sale: null,
          ...artwork,
        }),
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({ internalID: "artwork-internal-id" }),
      })
      await flushPromiseQueue()
    }

    const getRefetchOperations = () =>
      environment.mock
        .getAllOperations()
        .filter((operation) => operation.request.node.operation.name === "ArtworkRefetchQuery")

    const leaveAndReturn = async () => {
      // The checkout is pushed on top of the artwork
      await act(() => setFocused(false))
      await flushPromiseQueue()

      // The checkout is closed
      await act(() => setFocused(true))
      await flushPromiseQueue()
    }

    it.each([
      ["can be bought", { isAcquireable: true, isOfferable: false }],
      ["takes offers", { isAcquireable: false, isOfferable: true }],
    ])("refetches an artwork that %s without hiding the page", async (_, artwork) => {
      await renderArtwork(artwork)
      await leaveAndReturn()

      expect(getRefetchOperations()).toHaveLength(1)
      // The route's `artworkID`, the same value the page loaded with
      expect(getRefetchOperations()[0].request.variables).toEqual({ artworkID: "ignored" })
      // The page stays on screen while the refetch runs, instead of the loading skeleton
      expect(screen.getByLabelText("Artwork Details")).toBeOnTheScreen()
    })

    it("refetches me, so the partner offer is up to date too", async () => {
      await renderArtwork({ isAcquireable: true })
      expect(screen.queryByText(/Offer sent during checkout/)).not.toBeOnTheScreen()

      await leaveAndReturn()
      // ArtworkRefetchQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({ internalID: "artwork-internal-id", isAcquireable: true, sale: null }),
        Me: () => ({
          partnerOffersConnection: {
            edges: [
              {
                node: { isActive: true, isAvailable: true, note: "Offer sent during checkout" },
              },
            ],
          },
        }),
      })
      await flushPromiseQueue()

      expect(screen.getByText(/Offer sent during checkout/)).toBeOnTheScreen()
    })

    it("doesn't refetch an artwork that can't be bought", async () => {
      await renderArtwork({ isAcquireable: false, isOfferable: false })
      await leaveAndReturn()

      expect(getRefetchOperations()).toHaveLength(0)
    })

    it("keeps only the latest refetch when Android also emits modalDismissed", async () => {
      await renderArtwork({ isAcquireable: true })
      const executeSpy = jest.spyOn(environment, "execute")

      await act(() => setFocused(false))
      // `dismissModal` emits `modalDismissed` on Android, and the screen regains focus
      await act(() => {
        navigationEvents.emit("modalDismissed")
        setFocused(true)
      })
      await flushPromiseQueue()

      // Two requests go out, and Relay cancels the first one
      const sent = executeSpy.mock.calls.filter(
        ([{ operation }]) => operation.request.node.operation.name === "ArtworkRefetchQuery"
      )
      expect(sent).toHaveLength(2)
      expect(getRefetchOperations()).toHaveLength(1)

      // ArtworkRefetchQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({ internalID: "artwork-internal-id", isAcquireable: true, sale: null }),
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      await flushPromiseQueue()

      expect(getRefetchOperations()).toHaveLength(0)
      expect(screen.getByLabelText("Artwork Details")).toBeOnTheScreen()
    })

    it("stops the pull-to-refresh spinner when the refetch replaces it", async () => {
      // The React Native jest preset's RefreshControl mock keeps a reference to the last mounted one
      const refreshControl = () => (RefreshControl as any).latestRef.props
      await renderArtwork({ isAcquireable: true })

      await act(() => refreshControl().onRefresh())
      expect(refreshControl().refreshing).toBe(true)

      // Leave and return before the pull-to-refresh finishes
      await leaveAndReturn()

      expect(refreshControl().refreshing).toBe(false)
    })
  })

  describe("Live Auction States", () => {
    describe("has the correct state for a work that is in an auction that is currently live", () => {
      it("for which I am registered", async () => {
        await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

        // ArtworkAboveTheFoldQuery
        await resolveMostRecentRelayOperation(environment, {
          Artwork() {
            return merge(
              {},
              ArtworkFixture,
              ArtworkFromLiveAuctionRegistrationClosed,
              RegisteredBidder
            )
          },
        })

        expect(screen.getByText("Enter live bidding")).toBeOnTheScreen()
      })

      it("for which I am not registered and registration is open", async () => {
        await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

        // ArtworkAboveTheFoldQuery
        await resolveMostRecentRelayOperation(environment, {
          Artwork() {
            return merge(
              {},
              ArtworkFixture,
              ArtworkFromLiveAuctionRegistrationClosed,
              NotRegisteredToBid
            )
          },
        })

        await flushPromiseQueue()

        expect(screen.getByText("Watch live bidding")).toBeOnTheScreen()
        expect(screen.getByText("Registration closed")).toBeOnTheScreen()
      })

      it("for which I am not registered and registration is closed", async () => {
        await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

        // ArtworkAboveTheFoldQuery
        await resolveMostRecentRelayOperation(environment, {
          Artwork() {
            return merge(
              {},
              ArtworkFixture,
              ArtworkFromLiveAuctionRegistrationOpen,
              NotRegisteredToBid
            )
          },
        })

        expect(screen.getByText("Enter live bidding")).toBeOnTheScreen()
      })
    })
  })

  describe("Partner Section", () => {
    it("should display contact gallery button when partner is inquireable", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork() {
          return {
            isUnlisted: false,
            collectorSignals: null,
          }
        },
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })

      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)

      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          collectorSignals: null,
          isUnlisted: false,
          context: {
            isAuction: false,
          },
          partner: {
            type: "Gallery",
            isInquireable: true,
          },
          sale: {
            isBenefit: false,
            isGalleryAuction: false,
          },
        }),
      })

      expect(screen.getByText("Gallery")).toBeOnTheScreen()
      expect(screen.getByText("Questions about this piece?")).toBeOnTheScreen()
      expect(screen.getByText("Contact Gallery")).toBeOnTheScreen()
    })

    it("should not display contact gallery button when partner is not inquireable", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork() {
          return {
            isUnlisted: false,
            collectorSignals: null,
          }
        },
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })

      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)

      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          context: {
            isAuction: false,
          },
          partner: {
            type: "Gallery",
            isInquireable: false,
          },
          sale: {
            isBenefit: false,
            isGalleryAuction: false,
          },
        }),
      })

      expect(screen.getByText("Gallery")).toBeOnTheScreen()
      expect(screen.queryByText("Questions about this piece?")).not.toBeOnTheScreen()
      expect(screen.queryByText("Contact Gallery")).not.toBeOnTheScreen()
    })
  })

  describe("Shipping and taxes", () => {
    it("should be rendered when the work has `for sale` availability", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          collectorSignals: null,
        }),
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          isInAuction: false,
          isForSale: true,
        }),
      })

      await flushPromiseQueue()

      expect(screen.getByText("Shipping and taxes")).toBeOnTheScreen()
    })

    it("should NOT be rendered if the work has any other availability", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })
      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          isForSale: false,
        }),
      })

      expect(screen.queryByText("Shipping and taxes")).not.toBeOnTheScreen()
    })

    it("should NOT be rendered if the work is in auction", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          isInAuction: true,
        }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          isForSale: false,
        }),
      })

      expect(screen.queryByText("Shipping and taxes")).not.toBeOnTheScreen()
    })
  })

  describe("Artsy Guarantee section", () => {
    it("should be displayed when eligible for artsy guarantee", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          collectorSignals: null,
          isUnlisted: false,
          isEligibleForArtsyGuarantee: true,
          context: {
            isAuction: false,
          },
        }),
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          isEligibleForArtsyGuarantee: true,
          context: {
            isAuction: false,
          },
        }),
      })

      await flushPromiseQueue()

      expect(
        screen.getByText("Be covered by the Artsy Guarantee when you check out with Artsy")
      ).toBeOnTheScreen()
    })

    it("should not be displayed when ineligible for artsy guarantee", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          isEligibleForArtsyGuarantee: false,
        }),
      })

      await flushPromiseQueue()

      expect(
        screen.queryByText("Be covered by the Artsy Guarantee when you check out with Artsy")
      ).toBeNull()
    })
  })

  describe("Context Card", () => {
    it("should NOT be displayed if the work is in a non-auction sale", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          isForSale: false,
          context: {
            isAuction: false,
          },
        }),
      })

      await flushPromiseQueue()

      expect(screen.queryByText("Auction")).toBeNull()
    })

    it("should be displayed if the work is in an auction", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          slug: "/whatever",
        }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          exhibitionHistory: null,
          provenance: null,
          literature: null,
          isEligibleForArtsyGuarantee: false,
          context: {
            __typename: "Sale",
            isAuction: true,
          },
        }),
      })

      await flushPromiseQueue()

      expect(screen.getByText("Auction")).toBeOnTheScreen()
      expect(screen.getByLabelText("Context Card Image")).toBeOnTheScreen()
    })
  })

  describe("About the work section", () => {
    it("should NOT be rendered", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          description: null,
          additionalInformation: null,
        }),
      })

      await flushPromiseQueue()

      expect(screen.queryByText("About the work")).toBeNull()
    })

    it("should be rendered", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          description: "Artwork Description",
        }),
      })

      await flushPromiseQueue()

      expect(screen.getByText("About the work")).toBeOnTheScreen()
    })
  })

  describe("Provenance/Exhibition history/Bibliography", () => {
    it("should NOT be rendered", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          provenance: null,
          exhibitionHistory: null,
          literature: null,
        }),
      })

      await flushPromiseQueue()

      expect(screen.queryByText("Provenance")).toBeNull()
      expect(screen.queryByText("Exhibition history")).toBeNull()
      expect(screen.queryByText("Bibliography")).toBeNull()
    })

    it("should be rendered", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          provenance: "Text",
          exhibitionHistory: "Text",
          literature: "Text",
        }),
      })

      await flushPromiseQueue()

      expect(screen.getByText("Provenance")).toBeOnTheScreen()
      expect(screen.getByText("Exhibition history")).toBeOnTheScreen()
      expect(screen.getByText("Bibliography")).toBeOnTheScreen()
    })
  })

  describe("About the artist", () => {
    it("should NOT be rendered", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          artist: null,
        }),
      })

      await flushPromiseQueue()

      expect(screen.queryByText("About the artist")).toBeNull()
    })

    it("should be rendered", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          artist: {
            biographyBlurb: {
              text: "Artist Text",
            },
          },
        }),
      })

      await flushPromiseQueue()

      expect(screen.getByText("About the artist")).toBeOnTheScreen()
    })
  })

  describe("Other works", () => {
    it("should NOT be rendered", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          contextGrids: [
            {
              title: "Grid Name",
              artworks: {
                edges: [],
              },
            },
          ],
        }),
      })

      await flushPromiseQueue()

      expect(screen.queryByText("Grid Name")).toBeNull()
    })

    it("should be rendered", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork() {
          return {
            collectorSignals: null,
            artist: null,
            isUnlisted: false,
            sale: null,
          }
        },
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: false,
          // skip about the artist section
          artist: null,
          context: {
            isAuction: false,
          },
          artistSeriesConnection: null,
          contextGrids: [
            {
              title: "Grid Name",
              artworks: {
                edges: [
                  {
                    node: {
                      internalID: "Grid Node One",
                    },
                  },
                ],
              },
            },
          ],
        }),
      })

      await flushPromiseQueue()

      expect(screen.getByText("Grid Name")).toBeOnTheScreen()
    })
  })

  describe("Unlisted Private Artworks", () => {
    it("renders correct components for unlisted private artworks", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({ isUnlisted: true, collectorSignals: null, figures: [mockImageFigure] }),
        Me: () => ({ partnerOffersConnection: { edges: [] } }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: true,
          isForSale: true,
          isInAuction: false,
          collectorSignals: null,
          partner: {
            type: "foo",
            cities: ["Unlisted Partner City"],
          },
          sale: {
            isBenefit: false,
            isGalleryAuction: false,
          },
        }),
      })

      await flushPromiseQueue()

      // Hidden in unlisted private artworks
      // ArtworkHistory
      expect(screen.queryByText("Bibliography")).not.toBeOnTheScreen()
      // OtherWorks
      expect(screen.queryByLabelText("Context Grid CTA")).not.toBeOnTheScreen()
      // ArtworksInSeriesRail
      expect(screen.queryByText(/^More from this series$/i)).not.toBeOnTheScreen()
      // ArtistSeriesMoreSeries
      expect(screen.queryByText("Series from this artist")).not.toBeOnTheScreen()

      // Displayed in unlisted private artworks
      expect(screen.getByLabelText("Image Carousel")).toBeOnTheScreen()
      expect(screen.getByLabelText("Artwork Details")).toBeOnTheScreen()
      // ShippingAndTaxes
      expect(screen.getByText(/^Ships from /)).toBeOnTheScreen()
      // PrivateArtworkExclusiveAccess
      expect(screen.getByText(/This work was privately shared by/)).toBeOnTheScreen()
      // PartnerCard
      expect(screen.getByText("Unlisted Partner City")).toBeOnTheScreen()
      // PrivateArtworkMetadata
      expect(screen.getByLabelText("Condition")).toBeOnTheScreen()

      expect(screen.getByText("Read More")).toBeTruthy()
    })

    it("tracks partner name taps", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      // ArtworkAboveTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: true,
        }),
      })
      // ArtworkMarkAsRecentlyViewedQuery
      await resolveMostRecentRelayOperation(environment)
      // ArtworkBelowTheFoldQuery
      await resolveMostRecentRelayOperation(environment, {
        Artwork: () => ({
          isUnlisted: true,
          isForSale: true,
          isInAuction: false,
          partner: {
            name: "Test Partner",
            type: "foo",
          },
          sale: {
            isBenefit: false,
            isGalleryAuction: false,
          },
        }),
      })

      await flushPromiseQueue()

      await fireEvent.press(screen.getByTestId("test-partner-button"))

      expect(mockTrackEvent).toBeCalledWith(
        expect.objectContaining({
          action: "tappedLink",
          context_module: "artworkDetails",
          context_screen_owner_type: "artwork",
          destination_screen_owner_type: "partner",
          destination_path: expect.stringMatching(/^\/partner\//),
        })
      )
    })
  })

  describe("Order webview callbacks", () => {
    it("triggers navigating to the order details on Order Submission event", async () => {
      await renderWithWrappers(<TestRenderer />, { includeNavigation: true })

      await resolveMostRecentRelayOperation(environment)

      await act(() => callback?.({ orderId: "order-id", isPurchase: false }))

      await flushPromiseQueue()

      expect(goBack).toHaveBeenCalled()

      await waitFor(() => expect(navigate).toHaveBeenCalledWith("/orders/order-id/details"))
    })
  })
})

const mockImageFigure = {
  __typename: "Image",
  url: "https://example.com/image.jpg",
  width: 800,
  height: 600,
  imageVersions: ["large"],
}

const mockZoomableFigure = {
  ...mockImageFigure,
  deepZoom: {
    image: { tileSize: 256, url: "", format: "jpg", size: { width: 800, height: 600 } },
  },
}
