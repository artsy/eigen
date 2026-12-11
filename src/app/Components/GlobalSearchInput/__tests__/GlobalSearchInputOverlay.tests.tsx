import { OwnerType } from "@artsy/cohesion"
import { PortalHost } from "@gorhom/portal"
import { fireEvent, screen, waitFor, within } from "@testing-library/react-native"
import { GlobalSearchInputOverlay } from "app/Components/GlobalSearchInput/GlobalSearchInputOverlay"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { useExperimentFlag } from "app/system/flags/hooks/useExperimentFlag"
import { navigate } from "app/system/navigation/navigate"
import { getMockRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { useEnableArtAssistant } from "app/utils/hooks/useEnableArtAssistant"
import { useEnableArtAssistantSearchChip } from "app/utils/hooks/useEnableArtAssistantSearchChip"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { resolveMostRecentRelayOperation } from "app/utils/tests/resolveMostRecentRelayOperation"

jest.mock("app/system/flags/hooks/useExperimentFlag", () => ({
  useExperimentFlag: jest.fn(),
}))

jest.mock("app/utils/hooks/useEnableArtAssistant", () => ({
  useEnableArtAssistant: jest.fn(),
}))

jest.mock("app/utils/hooks/useEnableArtAssistantSearchChip", () => ({
  useEnableArtAssistantSearchChip: jest.fn(),
}))

jest.mock("app/utils/hooks/useSelectedTab", () => ({
  useSelectedTab: jest.fn().mockReturnValue("home"),
}))

jest.mock("app/system/navigation/navigate", () => ({
  navigate: jest.fn(),
}))

// Reanimated's test mock doesn't run the chip's animations, so assert on the hook's inputs
const mockHideOnScroll = { onScroll: jest.fn(), reset: jest.fn() }
jest.mock("app/Components/GlobalSearchInput/useHideOnScroll", () => ({
  useHideOnScroll: () => ({ isVisible: { get: () => true }, ...mockHideOnScroll }),
}))

const renderOverlay = (props: { hideModal?: () => void } = {}) =>
  renderWithWrappers(
    <>
      <PortalHost name={`${OwnerType.home}-SearchOverlay`} />
      <GlobalSearchInputOverlay
        ownerType={OwnerType.home}
        visible
        hideModal={props.hideModal ?? jest.fn()}
      />
    </>,
    { includeNavigation: true }
  )

const mockSearchChip = (enableArtAssistantSearchChip: boolean) => {
  jest.mocked(useEnableArtAssistantSearchChip).mockReturnValue(enableArtAssistantSearchChip)
}

const typeQuery = (query: string) =>
  fireEvent.changeText(screen.getByLabelText("Search artists, artworks, galleries etc."), query)

describe("GlobalSearchInputOverlay", () => {
  const mockUseExperimentFlag = useExperimentFlag as jest.Mock

  beforeEach(() => {
    jest.clearAllMocks()
    mockSearchChip(false)
    jest.mocked(useEnableArtAssistant).mockReturnValue(false)
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableArtsyLens: true })
  })

  describe("the Art Assistant entry point", () => {
    it("is hidden when its experiment is off", async () => {
      mockUseExperimentFlag.mockReturnValue(false)

      await renderOverlay()

      expect(screen.queryByTestId("art-assistant-search-overlay-button")).not.toBeOnTheScreen()
    })

    it("dismisses the overlay and navigates to Art Assistant", async () => {
      jest.mocked(useEnableArtAssistant).mockReturnValue(true)
      const hideModal = jest.fn()

      await renderOverlay({ hideModal })

      await fireEvent.press(screen.getByTestId("art-assistant-search-overlay-button"))

      expect(hideModal).toHaveBeenCalledTimes(1)
      expect(navigate).toHaveBeenCalledWith("/art-assistant")
    })

    it("stays available while the user types a search query", async () => {
      jest.mocked(useEnableArtAssistant).mockReturnValue(true)

      await renderOverlay()

      await fireEvent.changeText(
        screen.getByLabelText("Search artists, artworks, galleries etc."),
        "banksy"
      )

      expect(screen.getByTestId("art-assistant-search-overlay-button")).toBeOnTheScreen()
    })
  })

  describe("the camera icon inside the input", () => {
    it("carries the icon over from the collapsed search bar", async () => {
      mockUseExperimentFlag.mockImplementation((key) => key === "onyx_artsy-lens")

      await renderOverlay()

      expect(screen.getByTestId("search-overlay-camera-icon")).toBeOnTheScreen()
    })

    it("hides the icon when onyx_artsy-lens is off", async () => {
      mockUseExperimentFlag.mockReturnValue(false)

      await renderOverlay()

      expect(screen.queryByTestId("search-overlay-camera-icon")).not.toBeOnTheScreen()
    })

    // iOS draws its own clear button in this exact spot once there's text.
    it("yields the slot once there is a query for the clear button to clear", async () => {
      mockUseExperimentFlag.mockImplementation((key) => key === "onyx_artsy-lens")

      await renderOverlay()

      await fireEvent.changeText(
        screen.getByLabelText("Search artists, artworks, galleries etc."),
        "banksy"
      )

      expect(screen.queryByTestId("search-overlay-camera-icon")).not.toBeOnTheScreen()
    })

    it("dismisses the overlay and navigates to /lens on press", async () => {
      mockUseExperimentFlag.mockImplementation((key) => key === "onyx_artsy-lens")
      const hideModal = jest.fn()

      await renderOverlay({ hideModal })

      await fireEvent.press(screen.getByTestId("search-overlay-camera-icon"))

      expect(hideModal).toHaveBeenCalledTimes(1)
      expect(navigate).toHaveBeenCalledWith("/lens")
    })

    it("reports the tap against the overlay, not the search bar", async () => {
      mockUseExperimentFlag.mockImplementation((key) => key === "onyx_artsy-lens")

      await renderOverlay()

      await fireEvent.press(screen.getByTestId("search-overlay-camera-icon"))

      expect(mockTrackEvent).toHaveBeenCalledExactlyOnceWith({
        action: "tappedSearchByImage",
        context_module: "searchOverlay",
        context_screen_owner_type: "home",
        destination_screen_owner_type: "searchByImage",
        type: "search_input_icon",
      })
    })
  })
})

describe("GlobalSearchInputOverlay — Art Assistant entry point", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockSearchChip(false)
    jest.mocked(useExperimentFlag).mockReturnValue(false)
    jest.mocked(useEnableArtAssistant).mockReturnValue(true)
  })

  it("dismisses the overlay and navigates to the Art Assistant on press", async () => {
    const hideModal = jest.fn()

    await renderOverlay({ hideModal })

    await fireEvent.press(screen.getByTestId("art-assistant-search-overlay-button"))

    expect(hideModal).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalledWith("/art-assistant")
  })

  it("prefills Art Assistant with the search query", async () => {
    await renderOverlay()

    await fireEvent.changeText(
      screen.getByLabelText("Search artists, artworks, galleries etc."),
      " moody seascapes "
    )
    await fireEvent.press(screen.getByTestId("art-assistant-search-overlay-button"))

    expect(navigate).toHaveBeenCalledWith("/art-assistant", {
      passProps: { initialPrompt: "moody seascapes" },
    })
  })

  it("reports the tap against the overlay, not the search bar", async () => {
    await renderOverlay()

    await fireEvent.press(screen.getByTestId("art-assistant-search-overlay-button"))

    expect(mockTrackEvent).toHaveBeenCalledExactlyOnceWith({
      action: "tappedArtAssistant",
      context_module: "searchOverlay",
      context_screen_owner_type: "home",
      destination_screen_owner_type: "artAssistant",
      type: "icon",
    })
  })
})

describe("GlobalSearchInputOverlay — Ask Art Assistant chip", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useExperimentFlag).mockReturnValue(false)
    jest.mocked(useEnableArtAssistant).mockReturnValue(true)
  })

  describe("when the flag is off", () => {
    beforeEach(() => {
      mockSearchChip(false)
    })

    it("doesn't show the chip while the user types", async () => {
      await renderOverlay()

      await typeQuery("banksy")

      expect(screen.queryByTestId("art-assistant-search-chip")).not.toBeOnTheScreen()
    })
  })

  describe("when the flag is on", () => {
    beforeEach(() => {
      mockSearchChip(true)
    })

    it("doesn't show the chip before the query is long enough to search", async () => {
      await renderOverlay()

      expect(screen.queryByTestId("art-assistant-search-chip")).not.toBeOnTheScreen()

      await typeQuery(" b ")

      expect(screen.queryByTestId("art-assistant-search-chip")).not.toBeOnTheScreen()
    })

    it("shows the chip with the query once the user starts searching", async () => {
      await renderOverlay()

      await typeQuery("Blue paintings with a dog")

      expect(screen.getByTestId("art-assistant-search-chip")).toBeOnTheScreen()
      expect(screen.getByText("“Blue paintings with a dog”")).toBeOnTheScreen()
      expect(screen.getByTestId("art-assistant-search-overlay-button")).toBeOnTheScreen()
    })

    it("sends the query to Art Assistant on press", async () => {
      await renderOverlay()

      await typeQuery(" Blue paintings with a dog ")
      await fireEvent.press(screen.getByTestId("art-assistant-search-chip"))

      expect(navigate).toHaveBeenCalledWith("/art-assistant", {
        passProps: { initialPrompt: "Blue paintings with a dog", sendInitialPrompt: true },
      })
    })

    it("keeps the overlay open, so closing Art Assistant comes back to the search", async () => {
      const hideModal = jest.fn()

      await renderOverlay({ hideModal })

      await typeQuery("Blue paintings with a dog")
      await fireEvent.press(screen.getByTestId("art-assistant-search-chip"))

      expect(hideModal).not.toHaveBeenCalled()
      expect(screen.getByTestId("art-assistant-search-chip")).toBeOnTheScreen()
    })

    it("opens Art Assistant with the query ready to edit when AREnableArtAssistantSearchChipEditPrompt is on", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({
        AREnableArtAssistantSearchChipEditPrompt: true,
      })

      await renderOverlay()

      await typeQuery(" Blue paintings with a dog ")
      await fireEvent.press(screen.getByTestId("art-assistant-search-chip"))

      expect(navigate).toHaveBeenCalledWith("/art-assistant", {
        passProps: { initialPrompt: "Blue paintings with a dog", focusComposer: true },
      })
    })

    describe("hiding the chip on scroll", () => {
      const renderResults = async () => {
        await renderOverlay()
        await typeQuery("banksy")

        // The overlay, its pills and the results each load their own query
        await waitFor(async () => {
          await resolveMostRecentRelayOperation(getMockRelayEnvironment(), {
            // Pills stay disabled unless the search found results of their type
            SearchAggregationResults: () => ({ counts: [{ name: "artist", count: 3 }] }),
          })
          expect(screen.getByTestId("autosuggest-results-list")).toBeOnTheScreen()
        })
      }

      it("passes the results' scroll to the chip when AREnableArtAssistantSearchChipHideOnScroll is on", async () => {
        __globalStoreTestUtils__?.injectFeatureFlags({
          AREnableArtAssistantSearchChipHideOnScroll: true,
        })

        await renderResults()
        await fireEvent.scroll(screen.getByTestId("autosuggest-results-list"), {
          nativeEvent: { contentOffset: { y: 100 } },
        })

        expect(mockHideOnScroll.onScroll).toHaveBeenCalled()
      })

      it("leaves the chip in place when AREnableArtAssistantSearchChipHideOnScroll is off", async () => {
        __globalStoreTestUtils__?.injectFeatureFlags({
          AREnableArtAssistantSearchChipHideOnScroll: false,
        })

        await renderResults()
        await fireEvent.scroll(screen.getByTestId("autosuggest-results-list"), {
          nativeEvent: { contentOffset: { y: 100 } },
        })

        expect(mockHideOnScroll.onScroll).not.toHaveBeenCalled()
      })

      it("brings the chip back when the user picks another pill", async () => {
        await renderResults()
        mockHideOnScroll.reset.mockClear()

        const pills = screen.getByLabelText("Scroll view for result type filter options")
        await fireEvent.press(within(pills).getByText("Artist"))

        expect(mockHideOnScroll.reset).toHaveBeenCalled()
      })
    })

    it("tracks the tap as a chip", async () => {
      await renderOverlay()

      await typeQuery("banksy")
      await fireEvent.press(screen.getByTestId("art-assistant-search-chip"))

      expect(mockTrackEvent).toHaveBeenCalledExactlyOnceWith({
        action: "tappedArtAssistant",
        context_module: "searchOverlay",
        context_screen_owner_type: "home",
        destination_screen_owner_type: "artAssistant",
        type: "chip",
      })
    })
  })
})
