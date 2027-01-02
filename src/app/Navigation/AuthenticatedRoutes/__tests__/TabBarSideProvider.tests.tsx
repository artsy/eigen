import { act, renderHook } from "@testing-library/react-native"
import {
  TabBarSideProvider,
  useTabBarPopoverPlacement,
  useTabBarSide,
  useTabBarSideInsets,
} from "app/Navigation/AuthenticatedRoutes/TabBarSideProvider"
import { useBottomTabsInset } from "app/Navigation/AuthenticatedRoutes/useBottomTabsInset"
import { __globalStoreTestUtils__, GlobalStoreProvider } from "app/store/GlobalStore"
import { DeviceEventEmitter } from "react-native"
import { EdgeInsets, SafeAreaInsetsContext } from "react-native-safe-area-context"

jest.mock("app/Navigation/AuthenticatedRoutes/tabsConstants", () => ({
  BOTTOM_TABS_HEIGHT: 65,
  SIDE_TABS_WIDTH: 84,
}))

const moveVerticalBar = (side: "left" | "right" | null) =>
  act(() => DeviceEventEmitter.emit("verticalBarSideChange", { side }))

describe("TabBarSideProvider", () => {
  beforeEach(() => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableTabBarAtSide: true })
  })

  const setup = async (insets: Partial<EdgeInsets> = {}) => {
    const wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
      <GlobalStoreProvider>
        <SafeAreaInsetsContext.Provider
          value={{ top: 0, bottom: 34, left: 0, right: 0, ...insets }}
        >
          <TabBarSideProvider>{children}</TabBarSideProvider>
        </SafeAreaInsetsContext.Provider>
      </GlobalStoreProvider>
    )

    return renderHook(
      () => ({
        side: useTabBarSide(),
        sideInsets: useTabBarSideInsets(),
        bottomTabsInset: useBottomTabsInset(),
        popoverPlacement: useTabBarPopoverPlacement(),
      }),
      { wrapper }
    )
  }

  const AT_THE_BOTTOM = { side: null, bottomTabsInset: 99, popoverPlacement: "top" }

  it("keeps the tab bar at the bottom when the system has no bars at a side", async () => {
    // Like on an iPhone on its side
    const { result } = await setup({ left: 62, right: 62 })

    expect(result.current).toEqual({ ...AT_THE_BOTTOM, sideInsets: { left: 62, right: 62 } })
  })

  it("puts the tab bar at the right, in the strip that is already free there", async () => {
    const { result } = await setup({ right: 84 })

    await moveVerticalBar("right")

    expect(result.current).toEqual({
      side: "right",
      sideInsets: { left: 0, right: 84 },
      bottomTabsInset: 34,
      popoverPlacement: "left",
    })
  })

  it("puts the tab bar at the left, where no strip is free yet", async () => {
    const { result } = await setup()

    await moveVerticalBar("left")

    expect(result.current).toEqual({
      side: "left",
      sideInsets: { left: 84, right: 0 },
      bottomTabsInset: 34,
      popoverPlacement: "right",
    })
  })

  it("follows the system from one side to the other and back to the bottom", async () => {
    const { result } = await setup()

    await moveVerticalBar("left")
    await moveVerticalBar("right")

    expect(result.current).toMatchObject({ side: "right", sideInsets: { left: 0, right: 84 } })

    await moveVerticalBar(null)

    expect(result.current).toEqual({ ...AT_THE_BOTTOM, sideInsets: { left: 0, right: 0 } })
  })

  it("keeps the tab bar at the bottom when the feature flag is off", async () => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableTabBarAtSide: false })

    const { result } = await setup({ right: 84 })

    await moveVerticalBar("right")

    expect(result.current).toEqual({ ...AT_THE_BOTTOM, sideInsets: { left: 0, right: 84 } })
  })
})
