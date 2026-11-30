import { fireEvent, screen } from "@testing-library/react-native"
import {
  getContainerComponent,
  ModalScreenOverlay,
  ShareSheet,
} from "app/Components/ShareSheet/ShareSheet"
import { ShareSheetItem } from "app/Components/ShareSheet/types"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Platform } from "react-native"
import Share from "react-native-share"

let mockIsCurrentRouteModal = false
jest.mock("app/Navigation/utils/isCurrentRouteModal", () => ({
  isCurrentRouteModal: () => mockIsCurrentRouteModal,
}))

let mockItem: ShareSheetItem | null = null
const mockHideShareSheet = jest.fn()
jest.mock("app/Components/ShareSheet/ShareSheetContext", () => ({
  useShareSheet: () => ({
    isVisible: true,
    item: mockItem,
    showShareSheet: jest.fn(),
    hideShareSheet: mockHideShareSheet,
  }),
}))

// As if WhatsApp and Instagram were installed, so the test sees every row the sheet can show
jest.mock("app/utils/useCanOpenURL", () => ({
  useCanOpenURL: () => true,
}))

jest.mock("app/Scenes/Artwork/Components/InstagramStoryViewShot", () => ({
  InstagramStoryViewShot: () => null,
}))

describe("ShareSheet", () => {
  it("doesn't offer Instagram Stories for a page without an image", async () => {
    mockItem = {
      type: "default",
      href: "/show/the-big-show",
      internalID: "show-id",
      slug: "the-big-show",
      title: "The Big Show",
    }

    await renderWithWrappers(<ShareSheet />)

    expect(screen.getByText("Copy link")).toBeOnTheScreen()
    expect(screen.getByText("More")).toBeOnTheScreen()
    expect(screen.getByText("WhatsApp")).toBeOnTheScreen()
    expect(screen.queryByText("Instagram Stories")).not.toBeOnTheScreen()
  })

  it("offers Instagram Stories for an artist", async () => {
    mockItem = {
      type: "artist",
      href: "/artist/kaws",
      internalID: "artist-id",
      slug: "kaws",
      title: "KAWS",
      artists: [{ name: "KAWS" }],
      currentImageUrl: "https://example.com/kaws.jpg",
    }

    await renderWithWrappers(<ShareSheet />)

    expect(screen.getByText("Instagram Stories")).toBeOnTheScreen()
  })
})

describe("More", () => {
  const originalOS = Platform.OS
  const mockShareOpen = Share.open as jest.Mock

  beforeEach(() => {
    mockItem = {
      type: "artist",
      href: "/artist/kaws",
      internalID: "artist-id",
      slug: "kaws",
      title: "KAWS",
      artists: [{ name: "KAWS" }],
      currentImageUrl: "https://example.com/kaws.jpg",
    }
    mockShareOpen.mockResolvedValue({ message: "shared" })
  })

  afterEach(() => {
    Platform.OS = originalOS
    mockIsCurrentRouteModal = false
    mockHideShareSheet.mockClear()
    mockShareOpen.mockReset()
  })

  it("closes the sheet before opening the native share sheet on an iOS modal screen", async () => {
    Platform.OS = "ios"
    mockIsCurrentRouteModal = true

    await renderWithWrappers(<ShareSheet />)
    await fireEvent.press(screen.getByText("More"))

    expect(mockShareOpen).toHaveBeenCalled()
    expect(mockHideShareSheet.mock.invocationCallOrder[0]).toBeLessThan(
      mockShareOpen.mock.invocationCallOrder[0]
    )
  })

  it("keeps the sheet open under the native share sheet on a screen that isn't a modal", async () => {
    Platform.OS = "ios"
    mockIsCurrentRouteModal = false

    await renderWithWrappers(<ShareSheet />)
    await fireEvent.press(screen.getByText("More"))

    expect(mockShareOpen).toHaveBeenCalled()
    expect(mockHideShareSheet).toHaveBeenCalledTimes(1)
    expect(mockHideShareSheet.mock.invocationCallOrder[0]).toBeGreaterThan(
      mockShareOpen.mock.invocationCallOrder[0]
    )
  })
})

describe("getContainerComponent", () => {
  const originalOS = Platform.OS

  afterEach(() => {
    Platform.OS = originalOS
    mockIsCurrentRouteModal = false
  })

  it("puts the sheet in a full window overlay on an iOS modal screen", () => {
    Platform.OS = "ios"
    mockIsCurrentRouteModal = true

    expect(getContainerComponent()).toBe(ModalScreenOverlay)
  })

  it("leaves the sheet in the app on a screen that isn't a modal", () => {
    Platform.OS = "ios"
    mockIsCurrentRouteModal = false

    expect(getContainerComponent()).toBeUndefined()
  })

  it("leaves the sheet in the app on Android", () => {
    Platform.OS = "android"
    mockIsCurrentRouteModal = true

    expect(getContainerComponent()).toBeUndefined()
  })
})
