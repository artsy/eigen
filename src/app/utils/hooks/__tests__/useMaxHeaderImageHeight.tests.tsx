import { NAVBAR_HEIGHT } from "@artsy/palette-mobile"
import { HeaderHeightContext } from "@react-navigation/elements"
import { renderHook } from "@testing-library/react-native"
import { BOTTOM_TABS_HEIGHT } from "app/Navigation/AuthenticatedRoutes/tabsConstants"
import { useMaxHeaderImageHeight } from "app/utils/hooks/useMaxHeaderImageHeight"
import { PixelRatio } from "react-native"

describe("useMaxHeaderImageHeight", () => {
  const useScreenDimensionsSpy = jest.spyOn(
    jest.requireMock("app/utils/hooks"),
    "useScreenDimensions"
  )

  const useSafeAreaInsetsSpy = jest.spyOn(
    jest.requireMock("react-native-safe-area-context"),
    "useSafeAreaInsets"
  )

  const fontScaleSpy = jest.spyOn(PixelRatio, "getFontScale")

  beforeEach(() => {
    fontScaleSpy.mockReturnValue(1)
  })

  afterAll(() => {
    fontScaleSpy.mockRestore()
    useScreenDimensionsSpy.mockRestore()
    useSafeAreaInsetsSpy.mockRestore()
  })

  const setUp = async (height: number, navigatorHeaderHeight = 0) => {
    const safeAreaInsets = { top: 20, bottom: 34 }
    useScreenDimensionsSpy.mockReturnValue({ height, safeAreaInsets })
    useSafeAreaInsetsSpy.mockReturnValue(safeAreaInsets)

    const { result } = await renderHook(() => useMaxHeaderImageHeight(130), {
      wrapper: ({ children }: React.PropsWithChildren) => (
        <HeaderHeightContext.Provider value={navigatorHeaderHeight}>
          {children}
        </HeaderHeightContext.Provider>
      ),
    })
    return result.current
  }

  it("leaves room for the headers, the tab bar and the text", async () => {
    expect(await setUp(669)).toBe(669 - 20 - NAVBAR_HEIGHT - BOTTOM_TABS_HEIGHT - 34 - 130)
  })

  it("uses the height of the navigator's header when there is one", async () => {
    // The navigator's header includes the safe area at the top
    expect(await setUp(669, 82)).toBe(669 - 82 - BOTTOM_TABS_HEIGHT - 34 - 130)
  })

  it("leaves more room when the text is larger", async () => {
    fontScaleSpy.mockReturnValue(1.5)

    expect(await setUp(800)).toBe(800 - 20 - NAVBAR_HEIGHT - BOTTOM_TABS_HEIGHT - 34 - 130 * 1.5)
  })

  it("keeps half of the page for the picture in a very short window", async () => {
    expect(await setUp(400)).toBe((400 - 20 - NAVBAR_HEIGHT - BOTTOM_TABS_HEIGHT - 34) / 2)
  })
})
