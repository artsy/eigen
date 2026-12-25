import { useTabBarSide } from "app/Navigation/AuthenticatedRoutes/TabBarSideProvider"
import { BOTTOM_TABS_HEIGHT } from "app/Navigation/AuthenticatedRoutes/tabsConstants"
import { useSafeAreaInsets } from "react-native-safe-area-context"

/**
 * How much of the bottom of the window the tab bar covers, together with the safe area below it.
 * Only the safe area is left when the tab bar is at a side.
 * It doesn't know if the current screen shows the tab bar: see `hidesBottomTabs` for that.
 */
export const useBottomTabsInset = () => {
  const { bottom } = useSafeAreaInsets()
  const side = useTabBarSide()

  return side ? bottom : BOTTOM_TABS_HEIGHT + bottom
}
