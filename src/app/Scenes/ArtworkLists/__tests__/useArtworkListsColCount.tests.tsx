import { ScreenDimensionsProvider } from "@artsy/palette-mobile"
import { act, renderHook } from "@testing-library/react-native"
import { useArtworkListsColCount } from "app/Scenes/ArtworkLists/useArtworkListsColCount"
import { Dimensions } from "react-native"

describe("useArtworkListsColCount", () => {
  const initialWindow = Dimensions.get("window")

  const resizeWindow = (width: number, height: number) => {
    Dimensions.set({ window: { ...initialWindow, width, height } })
  }

  afterEach(async () => {
    await act(() => Dimensions.set({ window: initialWindow }))
  })

  it("follows the window when it changes size", async () => {
    resizeWindow(466, 678)

    const { result } = await renderHook(() => useArtworkListsColCount(), {
      wrapper: ScreenDimensionsProvider,
    })
    expect(result.current).toBe(2)

    await act(() => resizeWindow(951, 669))
    expect(result.current).toBe(3)

    await act(() => resizeWindow(466, 678))
    expect(result.current).toBe(2)
  })
})
