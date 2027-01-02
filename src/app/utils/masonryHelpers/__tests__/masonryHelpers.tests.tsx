import { ScreenDimensionsProvider } from "@artsy/palette-mobile"
import { act, renderHook } from "@testing-library/react-native"
import { getNumColumnsMasonry, useNumColumnsMasonry } from "app/utils/masonryHelpers"
import { Dimensions } from "react-native"

describe("getNumColumnsMasonry", () => {
  it.each([375, 440, 466, 700])("has two columns when the window is %i wide", (width) => {
    expect(getNumColumnsMasonry(width)).toBe(2)
  })

  it.each([701, 744, 834, 951, 1210, 1366])(
    "has three columns when the window is %i wide",
    (width) => {
      expect(getNumColumnsMasonry(width)).toBe(3)
    }
  )
})

describe("useNumColumnsMasonry", () => {
  const initialWindow = Dimensions.get("window")

  const resizeWindow = (width: number, height: number) => {
    Dimensions.set({ window: { ...initialWindow, width, height } })
  }

  afterEach(async () => {
    await act(() => Dimensions.set({ window: initialWindow }))
  })

  it("follows the window when it changes size", async () => {
    resizeWindow(466, 678)

    const { result } = await renderHook(() => useNumColumnsMasonry(), {
      wrapper: ScreenDimensionsProvider,
    })
    expect(result.current).toBe(2)

    await act(() => resizeWindow(951, 669))
    expect(result.current).toBe(3)

    await act(() => resizeWindow(466, 678))
    expect(result.current).toBe(2)
  })
})
