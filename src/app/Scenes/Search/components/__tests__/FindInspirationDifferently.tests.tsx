import { fireEvent, screen } from "@testing-library/react-native"
import { FindInspirationDifferently } from "app/Scenes/Search/components/FindInspirationDifferently"
import { navigate } from "app/system/navigation/navigate"
import { useEnableArtAssistant } from "app/utils/hooks/useEnableArtAssistant"
import { useEnableArtsyLens } from "app/utils/hooks/useEnableArtsyLens"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Dimensions } from "react-native"
import { isTablet } from "react-native-device-info"

jest.mock("app/utils/hooks/useEnableArtAssistant", () => ({
  useEnableArtAssistant: jest.fn(),
}))
jest.mock("app/utils/hooks/useEnableArtsyLens", () => ({
  useEnableArtsyLens: jest.fn(),
}))
jest.mock("app/utils/hooks/useFeatureFlag", () => ({
  useFeatureFlag: jest.fn(),
}))
jest.mock("app/system/navigation/navigate", () => ({
  navigate: jest.fn(),
}))

describe("FindInspirationDifferently", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(isTablet).mockReturnValue(false)
    jest.mocked(useEnableArtsyLens).mockReturnValue(false)
    jest.mocked(useEnableArtAssistant).mockReturnValue(false)
    jest.mocked(useFeatureFlag).mockReturnValue(false)
  })

  it("shows City Guide and Discover Daily when the other features are unavailable", async () => {
    await renderWithWrappers(<FindInspirationDifferently />)

    expect(screen.getByText("Discover Art Your Way")).toBeOnTheScreen()
    expect(screen.getByText("Discover Daily")).toBeOnTheScreen()
    expect(screen.getByText("City Guide")).toBeOnTheScreen()
    expect(screen.queryByText("Artsy Lens")).not.toBeOnTheScreen()
    expect(screen.queryByText("Art Assistant")).not.toBeOnTheScreen()
  })

  it("shows Artsy Lens only when it is enabled", async () => {
    jest.mocked(useEnableArtsyLens).mockReturnValue(true)

    await renderWithWrappers(<FindInspirationDifferently />)

    expect(screen.getByText("Artsy Lens")).toBeOnTheScreen()
    expect(screen.getByText("Discover Daily")).toBeOnTheScreen()
    expect(screen.queryByText("Art Assistant")).not.toBeOnTheScreen()
  })

  it("shows Art Assistant only when its entry point is enabled", async () => {
    jest.mocked(useEnableArtAssistant).mockReturnValue(true)

    await renderWithWrappers(<FindInspirationDifferently />)

    expect(screen.getByText("Art Assistant")).toBeOnTheScreen()
    expect(screen.queryByText("Artsy Lens")).not.toBeOnTheScreen()
  })

  it("exposes the card description and beta status to screen readers", async () => {
    jest.mocked(useEnableArtsyLens).mockReturnValue(true)

    await renderWithWrappers(<FindInspirationDifferently />)

    expect(screen.getByRole("button", { name: "Artsy Lens, beta" })).toHaveProp(
      "accessibilityHint",
      "Find matching art with just a photo"
    )
    expect(screen.getByRole("button", { name: "Discover Daily" })).toHaveProp(
      "accessibilityHint",
      "Find art you love, one swipe at a time"
    )
  })

  it.each([
    {
      name: "Artsy Lens, beta",
      href: "/lens",
      event: {
        action: "tappedCardGroup",
        context_module: "artDiscoveryMethods",
        context_screen_owner_type: "search",
        destination_screen_owner_type: "searchByImage",
        destination_path: "/lens",
        type: "thumbnail",
      },
    },
    {
      name: "Art Assistant, beta",
      href: "/art-assistant",
      event: {
        action: "tappedCardGroup",
        context_module: "artDiscoveryMethods",
        context_screen_owner_type: "search",
        destination_screen_owner_type: "artAssistant",
        destination_path: "/art-assistant",
        type: "thumbnail",
      },
    },
    {
      name: "Discover Daily",
      href: "/infinite-discovery",
      event: {
        action: "tappedCardGroup",
        context_module: "artDiscoveryMethods",
        context_screen_owner_type: "search",
        destination_screen_owner_type: "infiniteDiscoveryArtwork",
        destination_path: "/infinite-discovery",
        type: "thumbnail",
      },
    },
  ])("tracks one event and opens $name when its card is tapped", async ({ name, href, event }) => {
    jest.mocked(useEnableArtsyLens).mockReturnValue(true)
    jest.mocked(useEnableArtAssistant).mockReturnValue(true)

    await renderWithWrappers(<FindInspirationDifferently />)

    await fireEvent.press(screen.getByRole("button", { name }))

    expect(mockTrackEvent).toHaveBeenCalledTimes(1)
    expect(mockTrackEvent).toHaveBeenCalledWith(event)
    expect(navigate).toHaveBeenCalledWith(href)
  })

  it("opens the new City Guide when the itineraries flag is on", async () => {
    jest.mocked(useFeatureFlag).mockReturnValue(true)

    await renderWithWrappers(<FindInspirationDifferently />)

    expect(screen.getByText("BETA")).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole("button", { name: "City Guide, beta" }))

    expect(navigate).toHaveBeenCalledWith("/city-guide")
    expect(mockTrackEvent).toHaveBeenCalledTimes(1)
    expect(mockTrackEvent).toHaveBeenCalledWith({
      action: "tappedCardGroup",
      context_module: "artDiscoveryMethods",
      context_screen_owner_type: "search",
      destination_screen_owner_type: "cityGuide",
      destination_path: "/city-guide",
      type: "thumbnail",
    })
  })

  it("opens the legacy City Guide when the itineraries flag is off", async () => {
    await renderWithWrappers(<FindInspirationDifferently />)

    expect(screen.queryByText("BETA")).not.toBeOnTheScreen()
    await fireEvent.press(screen.getByRole("button", { name: "City Guide" }))

    expect(navigate).toHaveBeenCalledWith("/local-discovery")
    expect(mockTrackEvent).toHaveBeenCalledTimes(1)
    expect(mockTrackEvent).toHaveBeenCalledWith({
      action: "tappedCardGroup",
      context_module: "artDiscoveryMethods",
      context_screen_owner_type: "search",
      destination_screen_owner_type: "cityGuideMap",
      destination_path: "/local-discovery",
      type: "thumbnail",
    })
  })

  it("hides City Guide on tablets", async () => {
    jest.mocked(isTablet).mockReturnValue(true)
    jest.mocked(useFeatureFlag).mockReturnValue(true)

    await renderWithWrappers(<FindInspirationDifferently />)

    expect(screen.queryByText("City Guide")).not.toBeOnTheScreen()
    expect(screen.getByText("Discover Daily")).toBeOnTheScreen()
  })

  describe("in windows of different widths", () => {
    const initialWindow = Dimensions.get("window")

    afterEach(() => {
      Dimensions.set({ window: initialWindow })
    })

    it.each([
      { width: 466, cardsInARow: 2 },
      { width: 951, cardsInARow: 4 },
    ])("fits $cardsInARow cards in a row at $width", async ({ width, cardsInARow }) => {
      Dimensions.set({ window: { ...initialWindow, width, height: 670 } })

      await renderWithWrappers(<FindInspirationDifferently />)

      const room = width - 2 * 20 - (cardsInARow - 1) * 10
      expect(screen.getByTestId("discovery-card-Discover Daily")).toHaveStyle({
        width: room / cardsInARow,
      })
    })
  })
})
