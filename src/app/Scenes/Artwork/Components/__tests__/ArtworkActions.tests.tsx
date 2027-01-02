import { fireEvent, screen } from "@testing-library/react-native"
import { ArtworkActionsTestQuery } from "__generated__/ArtworkActionsTestQuery.graphql"
import { ArtworkListsProvider } from "app/Components/ArtworkLists/ArtworkListsStore"
import { LegacyNativeModules } from "app/NativeModules/LegacyNativeModules"
import { ArtworkActionsFragmentContainer } from "app/Scenes/Artwork/Components/ArtworkActions"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { navigate } from "app/system/navigation/navigate"
import { useEnableArtsyLens } from "app/utils/hooks/useEnableArtsyLens"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

jest.unmock("app/NativeModules/LegacyNativeModules")

jest.mock("app/utils/hooks/useEnableArtsyLens", () => ({
  useEnableArtsyLens: jest.fn(() => false),
}))

describe("ArtworkActions", () => {
  const { renderWithRelay } = setupTestWrapper<ArtworkActionsTestQuery>({
    Component: ({ artwork }) => (
      <ArtworkListsProvider>
        <ArtworkActionsFragmentContainer artwork={artwork!} shareOnPress={() => jest.fn()} />
      </ArtworkListsProvider>
    ),
    query: graphql`
      query ArtworkActionsTestQuery @relay_test_operation @raw_response_type {
        artwork(id: "some-artwork") {
          ...ArtworkActions_artwork
        }
      }
    `,
  })

  beforeEach(() => {
    __globalStoreTestUtils__?.setProductionMode()
  })

  it("renders buttons correctly", async () => {
    await renderWithRelay({
      Artwork: () => artworkActionsArtwork,
    })

    expect(screen.getByText("View in Room")).toBeOnTheScreen()
    expect(screen.getByText("Share")).toBeOnTheScreen()
  })

  it("does not show the View in Room option if the artwork is not hangable", async () => {
    const artworkActionsArtworkNotHangable = {
      ...artworkActionsArtwork,
      isHangable: false,
    }
    await renderWithRelay({
      Artwork: () => artworkActionsArtworkNotHangable,
    })

    expect(screen.getByText("Share")).toBeOnTheScreen()
    expect(screen.queryByText("View in Room")).not.toBeOnTheScreen()
  })

  it("should display 'Save' button", async () => {
    await renderWithRelay({
      Artwork: () => artworkActionsArtwork,
    })

    expect(screen.getByText("Save")).toBeOnTheScreen()
    expect(screen.queryByText("Saved")).not.toBeOnTheScreen()
  })

  it("should display 'Watch lot' button if work is in an open auction", async () => {
    const artworkActionsArtworkInAuction = {
      ...artworkActionsArtwork,
      sale: { isAuction: true, isClosed: false },
    }

    await renderWithRelay({
      Artwork: () => artworkActionsArtworkInAuction,
    })

    expect(screen.queryByText("Save")).not.toBeOnTheScreen()
    expect(screen.queryByText("Saved")).not.toBeOnTheScreen()
    expect(screen.getByText("Watch lot")).toBeOnTheScreen()
    expect(screen.getByLabelText("watch lot icon")).toBeOnTheScreen()
  })

  describe("without AR enabled", () => {
    it("does not show the View in Room option if the phone does not have AREnabled", async () => {
      LegacyNativeModules.ARCocoaConstantsModule.AREnabled = false

      await renderWithRelay({
        Artwork: () => artworkActionsArtwork,
      })

      expect(screen.getByText("Share")).toBeOnTheScreen()
    })
  })

  describe("Save button", () => {
    it("should trigger save mutation when user presses save button", async () => {
      const { env } = await renderWithRelay({
        Artwork: () => ({
          ...artworkActionsArtwork,
          isSaved: false,
        }),
      })

      expect(screen.getByLabelText("Save artwork")).toBeOnTheScreen()

      await fireEvent.press(screen.getByLabelText("Save artwork"))

      expect(env.mock.getMostRecentOperation().request.node.operation.name).toBe(
        "useSaveArtworkMutation"
      )
    })

    it("tracks save with artwork entity id and slug", async () => {
      const { mockResolveLastOperation } = await renderWithRelay({
        Artwork: () => ({
          ...artworkActionsArtwork,
          internalID: "artwork-internal-id",
          slug: "artwork-slug",
          isSaved: false,
        }),
      })

      await fireEvent.press(screen.getByLabelText("Save artwork"))

      await mockResolveLastOperation({
        SaveArtworkPayload: () => ({
          artwork: {
            id: "artwork12345",
            isSaved: true,
            collectorSignals: null,
          },
          me: null,
        }),
      })

      expect(mockTrackEvent.mock.calls[0]).toMatchInlineSnapshot(`
        [
          {
            "action_name": "artworkSave",
            "action_type": "success",
            "context_module": "ArtworkActions",
            "item_id": "artwork-internal-id",
            "item_slug": "artwork-slug",
          },
        ]
      `)
    })
  })

  describe("View in Room", () => {
    beforeEach(() => {
      LegacyNativeModules.ARCocoaConstantsModule.AREnabled = true
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableImprovedVIRViewInRoom: true })
    })

    afterEach(() => {
      jest.restoreAllMocks()
    })

    it("passes the high-res largeImageURL to the native presenter when available", async () => {
      const spy = jest
        .spyOn(LegacyNativeModules.ARTNativeScreenPresenterModule, "presentAugmentedRealityVIR")
        .mockImplementation(() => undefined)

      await renderWithRelay({
        Artwork: () => ({
          ...artworkActionsArtwork,
          image: { url: "image.com/medium", largeImageURL: "image.com/normalized" },
        }),
      })

      await fireEvent.press(screen.getByText("View in Room"))

      // lastCall (not calls[0]) so the assertion is robust to the shared native
      // mock accumulating calls across tests.
      expect(spy.mock.lastCall?.[0]).toBe("image.com/normalized")
    })

    it("falls back to the default url when largeImageURL is missing", async () => {
      const spy = jest
        .spyOn(LegacyNativeModules.ARTNativeScreenPresenterModule, "presentAugmentedRealityVIR")
        .mockImplementation(() => undefined)

      await renderWithRelay({
        Artwork: () => ({
          ...artworkActionsArtwork,
          image: { url: "image.com/medium", largeImageURL: null },
        }),
      })

      await fireEvent.press(screen.getByText("View in Room"))

      expect(spy.mock.lastCall?.[0]).toBe("image.com/medium")
    })

    it("uses the default url, not largeImageURL, when the improved-VIR flag is off", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ AREnableImprovedVIRViewInRoom: false })

      const spy = jest
        .spyOn(LegacyNativeModules.ARTNativeScreenPresenterModule, "presentAugmentedRealityVIR")
        .mockImplementation(() => undefined)

      await renderWithRelay({
        Artwork: () => ({
          ...artworkActionsArtwork,
          image: { url: "image.com/medium", largeImageURL: "image.com/normalized" },
        }),
      })

      await fireEvent.press(screen.getByText("View in Room"))

      expect(spy.mock.lastCall?.[0]).toBe("image.com/medium")
    })
  })

  describe("Find similar button", () => {
    const mockUseEnableArtsyLens = useEnableArtsyLens as jest.Mock

    afterEach(() => {
      mockUseEnableArtsyLens.mockReturnValue(false)
    })

    it("is hidden when the feature is off", async () => {
      await renderWithRelay({ Artwork: () => artworkActionsArtwork })

      expect(screen.queryByText("Find similar")).not.toBeOnTheScreen()
    })

    it("navigates to similar artworks and tracks the tap when the feature is on", async () => {
      mockUseEnableArtsyLens.mockReturnValue(true)

      await renderWithRelay({ Artwork: () => artworkActionsArtwork })

      await fireEvent.press(screen.getByText("Find similar"))

      expect(navigate).toHaveBeenCalledWith("/artwork/andreas-rod-prinzknecht/similar")
      expect(mockTrackEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          context_module: "artworkActions",
          context_screen_owner_type: "artwork",
          type: "find_similar",
        })
      )
    })
  })
})

const artworkActionsArtwork = {
  id: "artwork12345",
  internalID: "artwork-internal-id",
  slug: "andreas-rod-prinzknecht",
  image: {
    url: "image.com/image",
  },
  isHangable: true,
  heightCm: 10,
  widthCm: 10,
  customArtworkLists: {
    totalCount: 0,
  },
}
