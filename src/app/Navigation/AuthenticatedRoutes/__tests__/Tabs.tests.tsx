import { act, fireEvent, render, screen } from "@testing-library/react-native"
import { TabBarSideProvider } from "app/Navigation/AuthenticatedRoutes/TabBarSideProvider"
import { AuthenticatedRoutes } from "app/Navigation/AuthenticatedRoutes/Tabs"
import { internal_navigationRef } from "app/Navigation/navigationRef"
import { TestProviders } from "app/Providers"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { DeviceEventEmitter, StyleSheet } from "react-native"
import { EdgeInsets, SafeAreaInsetsContext } from "react-native-safe-area-context"

jest.mock("app/Navigation/AuthenticatedRoutes/tabsConstants", () => ({
  BOTTOM_TABS_HEIGHT: 65,
  SIDE_TABS_WIDTH: 84,
  TAB_BAR_ANIMATION_DURATION: 0,
}))
jest.mock("app/Navigation/AuthenticatedRoutes/modalRoutes", () => ({ modalRoutes: () => null }))
jest.mock("app/Navigation/AuthenticatedRoutes/HomeTab", () => ({ HomeTab: () => null }))
jest.mock("app/Navigation/AuthenticatedRoutes/SearchTab", () => ({ SearchTab: () => null }))
jest.mock("app/Navigation/AuthenticatedRoutes/InboxTab", () => ({ InboxTab: () => null }))
jest.mock("app/Navigation/AuthenticatedRoutes/FavoritesTab", () => ({ FavoritesTab: () => null }))
jest.mock("app/Navigation/AuthenticatedRoutes/ProfileTab", () => ({ ProfileTab: () => null }))

describe("The tab bar", () => {
  beforeEach(() => {
    __globalStoreTestUtils__?.injectState({ onboarding: { onboardingState: "complete" } })
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableTabBarAtSide: true })
  })

  const setup = (insets: Partial<EdgeInsets>) =>
    render(
      <TestProviders includeNavigation>
        <SafeAreaInsetsContext.Provider
          value={{ top: 0, bottom: 34, left: 0, right: 0, ...insets }}
        >
          <TabBarSideProvider>
            <AuthenticatedRoutes />
          </TabBarSideProvider>
        </SafeAreaInsetsContext.Provider>
      </TestProviders>
    )

  const moveVerticalBar = (side: "left" | "right" | null) =>
    act(() => DeviceEventEmitter.emit("verticalBarSideChange", { side }))

  const tabBarStyle = () => {
    let element = screen.getByTestId("bottom-tab-home", { includeHiddenElements: true })

    while (element.props.role !== "tablist" && element.parent) {
      element = element.parent
    }

    return StyleSheet.flatten(element.parent?.props.style)
  }

  it("is at the bottom when the system has no bars at a side", async () => {
    await setup({})

    expect(tabBarStyle()).toMatchObject({ bottom: 0, start: 0, end: 0, height: 99 })
  })

  it("is at the left when the system has its bars there", async () => {
    await setup({})
    await moveVerticalBar("left")

    expect(tabBarStyle()).toMatchObject({ top: 0, bottom: 0, start: 0, width: 84, display: "flex" })
    expect(tabBarStyle()).not.toHaveProperty("end")
  })

  it("is at the right when the system has its bars there", async () => {
    await setup({ right: 84 })
    await moveVerticalBar("right")

    expect(tabBarStyle()).toMatchObject({ top: 0, bottom: 0, end: 0, width: 84, display: "flex" })
    expect(tabBarStyle()).not.toHaveProperty("start")
  })

  it("disappears from the side on the screens that hide it", async () => {
    await setup({ right: 84 })
    await moveVerticalBar("right")

    const currentRoute = jest.spyOn(internal_navigationRef.current as any, "getCurrentRoute")

    currentRoute.mockReturnValue({ name: "Artwork" })
    await fireEvent.press(screen.getByTestId("bottom-tab-search"))

    expect(tabBarStyle()).toMatchObject({ width: 84, display: "none" })

    currentRoute.mockReturnValue({ name: "Artist" })
    await act(() => internal_navigationRef.current?.goBack())

    expect(tabBarStyle()).toMatchObject({ width: 84, display: "flex" })
  })
})
