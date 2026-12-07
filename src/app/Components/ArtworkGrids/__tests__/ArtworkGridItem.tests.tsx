import { ContextModule, OwnerType } from "@artsy/cohesion"
import { fireEvent, screen } from "@testing-library/react-native"
import { ArtworkGridItemTestsQuery } from "__generated__/ArtworkGridItemTestsQuery.graphql"
import { ArtworkFiltersStoreProvider } from "app/Components/ArtworkFilter/ArtworkFilterStore"
import Artwork from "app/Components/ArtworkGrids/ArtworkGridItem"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { LAST_SAVED_LIST_TTL } from "app/store/LastSavedListModel"
import { navigate } from "app/system/navigation/navigate"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { DateTime } from "luxon"
import { Platform } from "react-native"
import { graphql } from "react-relay"

describe("ArtworkGridItem", () => {
  const { renderWithRelay } = setupTestWrapper<ArtworkGridItemTestsQuery>({
    Component: (props) => (
      <ArtworkFiltersStoreProvider>
        <Artwork {...props} artwork={props.artwork!} />
      </ArtworkFiltersStoreProvider>
    ),
    query: graphql`
      query ArtworkGridItemTestsQuery @relay_test_operation {
        artwork(id: "the-artwork") {
          ...ArtworkGridItem_artwork
        }
      }
    `,
  })

  describe("navigation", () => {
    it("navigates to the Artwork screen", async () => {
      await renderWithRelay({
        Artwork: () => ({
          title: "Some Kind of Dinosaur",
          slug: "cool-artwork",
        }),
      })

      await fireEvent.press(screen.getByTestId("artworkGridItem-Some Kind of Dinosaur"))

      expect(navigate).toHaveBeenCalledExactlyOnceWith('<mock-value-for-field-"href">')
    })
  })

  describe("selection", () => {
    beforeEach(() => {
      jest.clearAllMocks()
    })

    it("shows the artwork as a checked checkbox when isSelected is true", async () => {
      await renderWithRelay(
        { Artwork: () => ({ title: "Some Kind of Dinosaur" }) },
        { isSelected: true }
      )

      expect(screen.getByRole("checkbox")).toBeChecked()
    })

    it("shows the artwork as an unchecked checkbox when isSelected is false", async () => {
      await renderWithRelay(
        { Artwork: () => ({ title: "Some Kind of Dinosaur" }) },
        { isSelected: false }
      )

      expect(screen.getByRole("checkbox")).not.toBeChecked()
    })

    it("calls onPress without navigating when the grid selects artworks", async () => {
      const onPress = jest.fn()
      await renderWithRelay(
        { Artwork: () => ({ title: "Some Kind of Dinosaur", slug: "cool-artwork" }) },
        { isSelected: false, onPress }
      )

      await fireEvent.press(screen.getByTestId("artworkGridItem-Some Kind of Dinosaur"))

      expect(onPress).toHaveBeenCalledWith("cool-artwork", expect.anything(), undefined)
      expect(navigate).not.toHaveBeenCalled()
    })

    it("turns off the long-press menu when the grid selects artworks", async () => {
      const originalOS = Platform.OS
      Platform.OS = "android"

      await renderWithRelay(
        { Artwork: () => ({ title: "Some Kind of Dinosaur" }) },
        { isSelected: false }
      )
      expect(screen.queryByTestId("android-context-menu-trigger")).not.toBeOnTheScreen()

      await renderWithRelay({ Artwork: () => ({ title: "Some Kind of Dinosaur" }) })
      expect(screen.getByTestId("android-context-menu-trigger")).toBeOnTheScreen()

      Platform.OS = originalOS
    })

    it("does not show the artwork as a checkbox by default", async () => {
      await renderWithRelay({ Artwork: () => ({ title: "Some Kind of Dinosaur" }) })

      expect(screen.queryByRole("checkbox")).not.toBeOnTheScreen()
    })
  })

  describe("tracking", () => {
    const trackTap = jest.fn()

    afterEach(() => {
      jest.clearAllMocks()
      __globalStoreTestUtils__?.reset()
    })

    it("sends an event when trackTap is passed", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({
            title: "Some Kind of Dinosaur",
            slug: "cool-artwork",
          }),
        },
        { itemIndex: 1, trackTap }
      )

      const touchableArtwork = screen.getByTestId("artworkGridItem-Some Kind of Dinosaur")
      await fireEvent.press(touchableArtwork)

      expect(trackTap).toBeCalledWith("cool-artwork", 1)
    })

    it("sends a tracking event when contextScreenOwnerType is included", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({
            title: "Some Kind of Dinosaur",
            slug: "cool-artwork",
            internalID: "abc1234",
            collectorSignals: null,
          }),
        },
        {
          contextScreenOwnerType: OwnerType.artist,
          contextScreenOwnerId: "abc124",
          contextScreenOwnerSlug: "andy-warhol",
          itemIndex: 0,
        }
      )

      const touchableArtwork = screen.getByTestId("artworkGridItem-Some Kind of Dinosaur")
      await fireEvent.press(touchableArtwork)

      expect(mockTrackEvent).toBeCalledWith({
        action: "tappedMainArtworkGrid",
        context_module: "artworkGrid",
        context_screen_owner_id: "abc124",
        context_screen_owner_slug: "andy-warhol",
        context_screen_owner_type: "artist",
        destination_screen_owner_id: "abc1234",
        destination_screen_owner_slug: "cool-artwork",
        destination_screen_owner_type: "artwork",
        position: 0,
        sort: "-decayed_merch",
        type: "thumbnail",
      })
    })

    it("sends a tracking event when partner offer is available", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({
            title: "Some Kind of Dinosaur",
            slug: "cool-artwork",
            internalID: "abc1234",
            sale: { isAuction: false },
            collectorSignals: {
              partnerOffer: {
                isAvailable: true,
                endAt: DateTime.fromMillis(Date.now()).plus({ hours: 12 }).toISO(),
                priceWithDiscount: { display: "$2,750" },
              },
              primaryLabel: "PARTNER_OFFER",
              auction: null,
            },
          }),
        },
        {
          contextScreenOwnerType: OwnerType.artist,
          contextScreenOwnerId: "abc124",
          contextScreenOwnerSlug: "andy-warhol",
          itemIndex: 0,
        }
      )

      const touchableArtwork = screen.getByTestId("artworkGridItem-Some Kind of Dinosaur")
      await fireEvent.press(touchableArtwork)

      expect(mockTrackEvent).toBeCalledWith({
        action: "tappedMainArtworkGrid",
        context_module: "artworkGrid",
        context_screen_owner_id: "abc124",
        context_screen_owner_slug: "andy-warhol",
        context_screen_owner_type: "artist",
        destination_screen_owner_id: "abc1234",
        destination_screen_owner_slug: "cool-artwork",
        destination_screen_owner_type: "artwork",
        position: 0,
        sort: "-decayed_merch",
        type: "thumbnail",
        signal_label: "Limited-Time Offer",
      })
    })

    describe("with auction signals", () => {
      it("sends a tracking event when with time left to bid label", async () => {
        await renderWithRelay(
          {
            Artwork: () => ({
              title: "Some Kind of Dinosaur",
              slug: "cool-artwork",
              internalID: "abc1234",
              sale: { isAuction: true },
              collectorSignals: {
                partnerOffer: null,
                primaryLabel: null,
                auction: {
                  bidCount: 7,
                  lotWatcherCount: 49,
                },
              },
            }),
          },
          {
            contextScreenOwnerType: OwnerType.artist,
            contextScreenOwnerId: "abc124",
            contextScreenOwnerSlug: "andy-warhol",
            itemIndex: 0,
          }
        )

        const touchableArtwork = screen.getByTestId("artworkGridItem-Some Kind of Dinosaur")
        await fireEvent.press(touchableArtwork)

        expect(mockTrackEvent).toBeCalledWith({
          action: "tappedMainArtworkGrid",
          context_module: "artworkGrid",
          context_screen_owner_id: "abc124",
          context_screen_owner_slug: "andy-warhol",
          context_screen_owner_type: "artist",
          destination_screen_owner_id: "abc1234",
          destination_screen_owner_slug: "cool-artwork",
          destination_screen_owner_type: "artwork",
          position: 0,
          sort: "-decayed_merch",
          type: "thumbnail",
          signal_bid_count: 7,
          signal_lot_watcher_count: 49,
          signal_label: "",
        })
      })

      it("sends a tracking event when with live bidding signal", async () => {
        await renderWithRelay(
          {
            Artwork: () => ({
              title: "Some Kind of Dinosaur",
              slug: "cool-artwork",
              internalID: "abc1234",
              sale: { isAuction: true },
              collectorSignals: {
                primaryLabel: null,
                partnerOffer: null,
                auction: { bidCount: 2, lotWatcherCount: 29 },
              },
            }),
          },
          {
            contextScreenOwnerType: OwnerType.artist,
            contextScreenOwnerId: "abc124",
            contextScreenOwnerSlug: "andy-warhol",
            itemIndex: 0,
          }
        )

        const touchableArtwork = screen.getByTestId("artworkGridItem-Some Kind of Dinosaur")
        await fireEvent.press(touchableArtwork)

        expect(mockTrackEvent).toBeCalledWith({
          action: "tappedMainArtworkGrid",
          context_module: "artworkGrid",
          context_screen_owner_id: "abc124",
          context_screen_owner_slug: "andy-warhol",
          context_screen_owner_type: "artist",
          destination_screen_owner_id: "abc1234",
          destination_screen_owner_slug: "cool-artwork",
          destination_screen_owner_type: "artwork",
          position: 0,
          sort: "-decayed_merch",
          type: "thumbnail",
          signal_bid_count: 2,
          signal_lot_watcher_count: 29,
          signal_label: "",
        })
      })
    })
  })

  describe("recent searches", () => {
    const getRecentSearches = () =>
      __globalStoreTestUtils__?.getCurrentState().search.recentSearches!

    afterEach(() => {
      __globalStoreTestUtils__?.reset()
    })

    it("is updated when an artwork clicked and updateRecentSearchesOnTap is true", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({
            title: "Some Kind of Dinosaur",
            slug: "cool-artwork",
            internalID: "abc1234",
            href: "/artwork/mikael-olson-some-kind-of-dinosaur",
            image: {
              url: "artsy.net/image-url",
            },
            artistNames: "Mikael Olson",
            date: 2015,
          }),
        },
        {
          contextScreenOwnerType: OwnerType.artist,
          contextScreenOwnerId: "abc124",
          contextScreenOwnerSlug: "andy-warhol",
          itemIndex: 0,
          updateRecentSearchesOnTap: true,
        }
      )

      await fireEvent.press(screen.getByTestId("artworkGridItem-Some Kind of Dinosaur"))

      expect(getRecentSearches()).toEqual([
        {
          type: "AUTOSUGGEST_RESULT_TAPPED",
          props: {
            imageUrl: "artsy.net/image-url",
            href: "/artwork/mikael-olson-some-kind-of-dinosaur",
            slug: "cool-artwork",
            displayLabel: "Mikael Olson, Some Kind of Dinosaur (2015)",
            __typename: "Artwork",
            displayType: "Artwork",
          },
        },
      ])
    })

    it("not updated when updateRecentSearchesOnTap is not passed, falling to false by default", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({ title: "Some Kind of Dinosaur" }),
        },
        {
          contextScreenOwnerType: OwnerType.artist,
          contextScreenOwnerId: "abc124",
          contextScreenOwnerSlug: "andy-warhol",
          itemIndex: 0,
        }
      )

      await fireEvent.press(screen.getByTestId("artworkGridItem-Some Kind of Dinosaur"))

      expect(getRecentSearches()).toEqual([])
    })
  })

  describe("in an open sale", () => {
    it("safely handles a missing sale_artwork", async () => {
      await renderWithRelay({
        Artwork: () => ({
          saleArtwork: null,
          title: "Some Kind of Dinosaur",
        }),
      })

      expect(screen.getByText("Some Kind of Dinosaur")).toBeOnTheScreen()
    })
  })

  describe("in a closed sale", () => {
    it("renders without throwing an error without any price information", async () => {
      await renderWithRelay({
        Artwork: () => ({
          sale: {
            isClosed: true,
          },
          title: "Some Kind of Dinosaur",
        }),
      })

      expect(screen.getByText("Some Kind of Dinosaur")).toBeOnTheScreen()
    })

    it("renders without throwing an error when an auction is about to open, but not closed or finished", async () => {
      await renderWithRelay({
        Artwork: () => ({
          title: "Some Kind of Dinosaur",
          sale: {
            isClosed: false,
            isAuction: true,
          },
          saleArtwork: {
            currentBid: { display: "$200" },
            counts: {
              bidderPositions: 1,
            },
          },
          collectorSignals: {
            auction: {
              bidCount: 1,
            },
          },
        }),
      })

      expect(screen.getByText("$200 (1 bid)")).toBeOnTheScreen()
    })

    it("does not show the partner name if hidePartner is set to true", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({
            saleArtwork: {
              currentBid: { display: "$200" },
            },
            sale: {
              isClosed: false,
              isAuction: true,
            },
            partner: {
              name: "partner",
            },
          }),
        },
        {
          hidePartner: true,
        }
      )

      expect(() => screen.getByText("partner")).toThrow()
    })

    it("shows the partner name if hidePartner is set to false", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({
            partner: {
              name: "partner",
            },
          }),
        },
        { hidePartner: false }
      )

      expect(screen.getByText("partner")).toBeOnTheScreen()
    })
  })

  describe("cascading end times", () => {
    it("shows the LotCloseInfo component when the sale has cascading end times", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({
            sale: {
              isClosed: false,
              isAuction: true,
              cascadingEndTimeIntervalMinutes: 1,
              startAt: "2020-11-23T12:41:37.960Z",
              extendedBiddingEndAt: "2051-11-23T12:41:37.960Z",
              endAt: "2050-11-23T12:41:37.960Z",
            },
            saleArtwork: {
              lotLabel: "1",
              lotID: "123",
            },
          }),
        },
        { showLotLabel: true }
      )

      expect(screen.getByText("Lot 1")).toBeOnTheScreen()
    })

    it("does not show the LotCloseInfo component when the sale does not have cascading end times", async () => {
      await renderWithRelay(
        {
          Artwork: () => ({
            sale: {
              isClosed: true,
              isAuction: true,
              cascadingEndTimeIntervalMinutes: null,
            },
            saleArtwork: {
              lotLabel: "Lot 1",
            },
          }),
        },
        {}
      )

      expect(screen.queryByText("Lot 1")).not.toBeOnTheScreen()
    })
  })

  describe("Save and Follow CTAs", () => {
    describe("Save CTA when ff and experiment are disabled", () => {
      it("renders Save old CTA", async () => {
        await renderWithRelay({
          Artwork: () => artwork,
        })

        expect(screen.getByTestId("empty-heart-icon")).toBeOnTheScreen()
        expect(screen.queryByTestId("filled-heart-icon")).not.toBeOnTheScreen()

        await fireEvent.press(screen.getByTestId("save-artwork-icon"))

        expect(screen.getByTestId("filled-heart-icon")).toBeOnTheScreen()
        expect(screen.queryByTestId("empty-heart-icon")).not.toBeOnTheScreen()
      })

      it("tracks save with artwork entity id, slug, and context", async () => {
        const { mockResolveLastOperation } = await renderWithRelay(
          {
            Artwork: () => ({
              ...artwork,
              availability: "for sale",
              isAcquireable: true,
              isBiddable: false,
              isInquireable: false,
              isOfferable: true,
            }),
          },
          {
            contextModule: ContextModule.newWorksForYouRail,
            contextScreenOwnerType: OwnerType.home,
          }
        )

        await fireEvent.press(screen.getByTestId("save-artwork-icon"))

        await mockResolveLastOperation({
          SaveArtworkPayload: () => ({
            artwork: {
              id: artwork.id,
              isSaved: true,
              collectorSignals: null,
            },
            me: null,
          }),
        })

        expect(mockTrackEvent.mock.calls[0]).toMatchInlineSnapshot(`
          [
            {
              "acquireable": true,
              "action": "success",
              "action_name": "artworkSave",
              "action_type": "success",
              "availability": "for sale",
              "biddable": false,
              "context_module": "newWorksForYouRail",
              "context_screen_owner_type": "home",
              "inquireable": false,
              "item_id": "abc1234",
              "item_slug": "cool-artwork",
              "offerable": true,
            },
          ]
        `)
      })

      it("does not render Save CTA if hideSaveIcon is true", async () => {
        await renderWithRelay({}, { hideSaveIcon: true })

        expect(screen.queryByTestId("empty-heart-icon")).not.toBeOnTheScreen()
        expect(screen.queryByTestId("filled-heart-icon")).not.toBeOnTheScreen()
      })

      it("does not render new Save and Follow CTAs", async () => {
        await renderWithRelay({}, { hideSaveIcon: false })

        expect(screen.queryByTestId("heart-icon-empty")).not.toBeOnTheScreen()
        expect(screen.queryByTestId("heart-icon-filled")).not.toBeOnTheScreen()

        expect(screen.queryByTestId("follow-icon-empty")).not.toBeOnTheScreen()
        expect(screen.queryByTestId("follow-icon-filled")).not.toBeOnTheScreen()
      })
    })

    describe("ARDefaultToLastSavedList", () => {
      describe("when the flag is enabled", () => {
        beforeEach(() => {
          __globalStoreTestUtils__?.injectFeatureFlags({ ARDefaultToLastSavedList: true })
        })

        it("saves to the last-used list instead of the default collection", async () => {
          __globalStoreTestUtils__?.injectState({
            lastSavedList: {
              lastSavedList: {
                internalID: "list-123",
                name: "My List",
                default: false,
                savedAt: Date.now(),
              },
            },
          })

          const { env } = await renderWithRelay({ Artwork: () => artwork })

          await fireEvent.press(screen.getByTestId("save-artwork-icon"))

          const operation = env.mock.getMostRecentOperation()
          expect(operation.request.node.operation.name).toBe(
            "useUpdateArtworkListsForArtworkMutation"
          )
          expect(operation.request.variables.input.addToCollectionIDs).toEqual(["list-123"])

          // Heart fills optimistically, before the server replies.
          expect(screen.getByTestId("filled-heart-icon")).toBeOnTheScreen()
        })

        it("forgets the remembered list when the server rejects the save", async () => {
          __globalStoreTestUtils__?.injectState({
            lastSavedList: {
              lastSavedList: {
                internalID: "list-123",
                name: "My List",
                default: false,
                savedAt: Date.now(),
              },
            },
          })

          const { mockResolveLastOperation } = await renderWithRelay({ Artwork: () => artwork })

          await fireEvent.press(screen.getByTestId("save-artwork-icon"))

          await mockResolveLastOperation({
            Mutation: () => ({
              artworksCollectionsBatchUpdate: {
                responseOrError: {
                  __typename: "ArtworksCollectionsBatchUpdateFailure",
                  mutationError: { statusCode: 422 },
                },
              },
            }),
          })

          expect(__globalStoreTestUtils__?.getCurrentState().lastSavedList.lastSavedList).toBeNull()
        })

        it("refreshes savedAt after saving to the remembered list", async () => {
          const staleSavedAt = Date.now() - 60_000
          __globalStoreTestUtils__?.injectState({
            lastSavedList: {
              lastSavedList: {
                internalID: "list-123",
                name: "My List",
                default: false,
                savedAt: staleSavedAt,
              },
            },
          })

          const { mockResolveLastOperation } = await renderWithRelay({ Artwork: () => artwork })

          await fireEvent.press(screen.getByTestId("save-artwork-icon"))

          await mockResolveLastOperation({
            Mutation: () => ({
              artworksCollectionsBatchUpdate: {
                responseOrError: { __typename: "ArtworksCollectionsBatchUpdateSuccess" },
              },
            }),
          })

          const stored = __globalStoreTestUtils__?.getCurrentState().lastSavedList.lastSavedList
          expect(stored?.internalID).toBe("list-123")
          expect(stored?.savedAt).toBeGreaterThan(staleSavedAt)
        })

        it("falls back to the default collection when the last-used list is the default", async () => {
          __globalStoreTestUtils__?.injectState({
            lastSavedList: {
              lastSavedList: {
                internalID: "some-id",
                name: "Saved Artworks",
                default: true,
                savedAt: Date.now(),
              },
            },
          })

          const { env } = await renderWithRelay({ Artwork: () => artwork })

          await fireEvent.press(screen.getByTestId("save-artwork-icon"))

          const operation = env.mock.getMostRecentOperation()
          expect(operation.request.node.operation.name).toBe("useSaveArtworkMutation")
        })

        it("saves to the default collection when there is no last-used list", async () => {
          __globalStoreTestUtils__?.injectState({
            lastSavedList: { lastSavedList: null },
          })

          const { env } = await renderWithRelay({ Artwork: () => artwork })

          await fireEvent.press(screen.getByTestId("save-artwork-icon"))

          const operation = env.mock.getMostRecentOperation()
          expect(operation.request.node.operation.name).toBe("useSaveArtworkMutation")
        })

        it("falls back to the default collection when the last-used list has expired", async () => {
          __globalStoreTestUtils__?.injectState({
            lastSavedList: {
              lastSavedList: {
                internalID: "list-123",
                name: "My List",
                default: false,
                savedAt: Date.now() - LAST_SAVED_LIST_TTL - 1,
              },
            },
          })

          const { env } = await renderWithRelay({ Artwork: () => artwork })

          await fireEvent.press(screen.getByTestId("save-artwork-icon"))

          const operation = env.mock.getMostRecentOperation()
          expect(operation.request.node.operation.name).toBe("useSaveArtworkMutation")
        })
      })

      it("uses the default collection when the flag is off, even with a last-used list", async () => {
        __globalStoreTestUtils__?.injectFeatureFlags({ ARDefaultToLastSavedList: false })
        __globalStoreTestUtils__?.injectState({
          lastSavedList: {
            lastSavedList: {
              internalID: "list-123",
              name: "My List",
              default: false,
              savedAt: Date.now(),
            },
          },
        })

        const { env } = await renderWithRelay({ Artwork: () => artwork })

        await fireEvent.press(screen.getByTestId("save-artwork-icon"))

        const operation = env.mock.getMostRecentOperation()
        expect(operation.request.node.operation.name).toBe("useSaveArtworkMutation")
      })
    })
  })

  describe("unlisted artworks", () => {
    it("shows exclusive access", async () => {
      await renderWithRelay({
        Artwork: () => ({
          isUnlisted: true,
        }),
      })

      expect(screen.getByText("Exclusive Access")).toBeOnTheScreen()
    })
  })

  describe("artwork signals", () => {
    describe("partner offer signal", () => {
      const futureDate = DateTime.fromMillis(Date.now())
        .plus({ days: 1, hours: 12, minutes: 1 })
        .toISO()

      const collectorSignals = {
        partnerOffer: {
          isAvailable: true,
          endAt: futureDate,
          priceWithDiscount: { display: "$2,750" },
        },
      }

      it("shows the limited-time offer signal for non-auction artworks", async () => {
        await renderWithRelay({
          Artwork: () => ({
            ...artwork,
            saleMessage: "$120,500",
            sale: { ...artwork.sale, isAuction: false },
            collectorSignals,
          }),
        })

        expect(screen.getByText("$120,500")).toBeOnTheScreen()
        expect(screen.getByText("Offer Expires 1d 12h")).toBeOnTheScreen()
      })

      it("doesn't show the limited-time offer signal for auction artworks", async () => {
        await renderWithRelay({
          // artwork is by default an auction
          Artwork: () => ({ ...artwork, collectorSignals }),
        })

        expect(screen.queryByText("Limited-Time Offer")).not.toBeOnTheScreen()
        expect(screen.queryByText("Exp. 1d 12h")).not.toBeOnTheScreen()
      })

      it("doesn't show the limited-time offer signal if priceOfferMessage is present", async () => {
        await renderWithRelay(
          {
            Artwork: () => ({
              ...artwork,
              sale: { ...artwork.sale, isAuction: false },
              collectorSignals,
            }),
          },
          {
            priceOfferMessage: {
              priceListedMessage: "$12,500",
              priceWithDiscountMessage: "$10,000",
            },
          }
        )

        expect(screen.queryByText("Limited-Time Offer")).not.toBeOnTheScreen()
        expect(screen.queryByText("Exp. 1d 12h")).not.toBeOnTheScreen()
      })
    })

    describe("auction signals", () => {
      describe("live auction", () => {
        it("shows the bidding live now signal", async () => {
          await renderWithRelay({
            Artwork: () => ({
              ...artwork,
              sale: { ...artwork.sale, isClosed: false },
              collectorSignals: { auction: { liveBiddingStarted: true } },
            }),
          })

          expect(screen.getByText("Bidding live now")).toBeOnTheScreen()
        })

        it("shows the bidding closed signal", async () => {
          await renderWithRelay({
            Artwork: () => ({
              ...artwork,
              sale: { ...artwork.sale, isClosed: false },
              collectorSignals: {
                auction: {
                  lotClosesAt: DateTime.fromMillis(Date.now()).minus({ days: 1 }).toISO(),
                },
              },
            }),
          })

          expect(screen.getByText("Bidding closed")).toBeOnTheScreen()
        })
      })

      describe("bidding timers", () => {
        // A frozen clock keeps the time left exact. On the real clock, a render in the same
        // millisecond as the setup shows "1d" instead of "23h 59m".
        beforeEach(() => {
          jest.useFakeTimers({ now: new Date("2026-01-15T12:00:00Z") })
        })

        afterEach(() => {
          jest.useRealTimers()
        })

        it("shows the Register by date", async () => {
          const registerDate = DateTime.fromMillis(Date.now()).plus({ days: 1 })

          await renderWithRelay({
            Artwork: () => ({
              ...artwork,
              sale: { ...artwork.sale, isClosed: false },
              collectorSignals: { auction: { registrationEndsAt: registerDate.toISO() } },
            }),
          })

          // Register by Aug 26
          expect(
            screen.getByText(`Register by ${registerDate.toFormat("MMM d")}`)
          ).toBeOnTheScreen()
        })

        it("shows the time left to bid", async () => {
          await renderWithRelay({
            Artwork: () => ({
              ...artwork,
              sale: { ...artwork.sale, isClosed: false },
              collectorSignals: {
                auction: {
                  lotClosesAt: DateTime.fromMillis(Date.now())
                    .plus({ hours: 23, minutes: 59 })
                    .toISO(),
                },
              },
            }),
          })

          expect(screen.getByText("23h 59m left to bid")).toBeOnTheScreen()
        })

        it("shows the extended left to bid in minutes", async () => {
          await renderWithRelay({
            Artwork: () => ({
              ...artwork,
              sale: { ...artwork.sale, isClosed: false },
              collectorSignals: {
                auction: {
                  lotClosesAt: DateTime.fromMillis(Date.now()).plus({ seconds: 59 }).toISO(),
                  onlineBiddingExtended: true,
                },
              },
            }),
          })

          expect(screen.getByText("Extended, 59s left")).toBeOnTheScreen()
        })
      })

      it("shows number of bids", async () => {
        await renderWithRelay({
          Artwork: () => ({
            ...artwork,
            sale: { ...artwork.sale, isClosed: false },
            saleArtwork: { currentBid: { display: "$3,700" } },
            collectorSignals: { auction: { bidCount: 7 } },
          }),
        })

        expect(screen.getByText("$3,700 (7 bids)")).toBeOnTheScreen()
      })
    })

    describe("social signal", () => {
      it("renders the increased interest signal", async () => {
        await renderWithRelay({
          Artwork: () => ({
            collectorSignals: {
              increasedInterest: true,
              curatorsPick: false,
            },
          }),
        })

        expect(screen.getByText("Increased Interest")).toBeOnTheScreen()
      })

      it("renders the curators' pick signal even when there's a increased interest signal", async () => {
        await renderWithRelay({
          Artwork: () => ({
            collectorSignals: {
              increasedInterest: true,
              curatorsPick: true,
            },
          }),
        })

        expect(screen.getByText("Curators’ Pick")).toBeOnTheScreen()
        expect(screen.queryByText("Increased Interest")).not.toBeOnTheScreen()
      })

      it("renders the curators pick signal", async () => {
        await renderWithRelay({
          Artwork: () => ({
            collectorSignals: {
              increasedInterest: false,
              curatorsPick: true,
            },
          }),
        })

        expect(screen.getByText("Curators’ Pick")).toBeOnTheScreen()
      })
    })
  })

  //
})

const artwork = {
  title: "Some Kind of Dinosaur",
  date: "2015",
  saleMessage: "Price on request",
  sale: {
    isAuction: true,
    isClosed: true,
    endAt: "2020-08-26T02:50:09+00:00",
    cascadingEndTimeIntervalMinutes: null,
  },
  isSaved: false,
  isUnlisted: false,
  saleArtwork: null,
  image: {
    url: "artsy.net/image-url",
    aspectRatio: 0.74,
  },
  artistNames: "Mikael Olson",
  partner: {
    name: "partner",
  },
  id: "mikael-olson-some-kind-of-dinosaur",
  href: "/artwork/mikael-olson-some-kind-of-dinosaur",
  slug: "cool-artwork",
  internalID: "abc1234",
  preview: {
    url: "artsy.net/image-url",
  },
  customArtworkLists: {
    totalCount: 0,
  },
}
