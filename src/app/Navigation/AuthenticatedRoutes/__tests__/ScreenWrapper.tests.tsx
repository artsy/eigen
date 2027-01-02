import { useScreenDimensions } from "@artsy/palette-mobile"
import { screen } from "@testing-library/react-native"
import { ScreenWrapper } from "app/Navigation/AuthenticatedRoutes/ScreenWrapper"
import * as TabBarSide from "app/Navigation/AuthenticatedRoutes/TabBarSideProvider"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Dimensions, Text } from "react-native"
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context"

const Content: React.FC = () => {
  const { width } = useScreenDimensions()
  const { left, right } = useSafeAreaInsets()

  return <Text>{JSON.stringify({ width, left, right })}</Text>
}

describe("ScreenWrapper", () => {
  const windowWidth = Dimensions.get("window").width

  beforeEach(() => {
    jest.spyOn(TabBarSide, "useTabBarSideInsets").mockReturnValue({ left: 84, right: 0 })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const setup = (hidesBottomTabs: boolean) =>
    renderWithWrappers(
      <SafeAreaInsetsContext.Provider value={{ top: 0, bottom: 34, left: 0, right: 0 }}>
        <ScreenWrapper hidesBottomTabs={hidesBottomTabs}>
          <Content />
        </ScreenWrapper>
      </SafeAreaInsetsContext.Provider>
    )

  it("leaves room for a tab bar at a side, once", async () => {
    await setup(false)

    const content = JSON.stringify({ width: windowWidth - 84, left: 0, right: 0 })

    expect(screen.getByText(content)).toBeOnTheScreen()
  })

  it("gives the whole width to the screens that hide the tab bar", async () => {
    await setup(true)

    const content = JSON.stringify({ width: windowWidth, left: 0, right: 0 })

    expect(screen.getByText(content)).toBeOnTheScreen()
  })
})
