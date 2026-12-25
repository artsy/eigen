import { SIDE_TABS_WIDTH } from "app/Navigation/AuthenticatedRoutes/tabsConstants"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { useVerticalBarSide } from "app/utils/hooks/useVerticalBarSide"
import { createContext, useContext } from "react"
import { useSafeAreaInsets } from "react-native-safe-area-context"

type TabBarSide = "left" | "right" | null

const TabBarSideContext = createContext<TabBarSide>(null)

/**
 * The tab bar goes to the side of the window that the system puts its own bars at. Everywhere else
 * it stays at the bottom.
 */
export const TabBarSideProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const verticalBarSide = useVerticalBarSide()
  const isEnabled = useFeatureFlag("AREnableTabBarAtSide")

  return (
    <TabBarSideContext.Provider value={isEnabled ? verticalBarSide : null}>
      {children}
    </TabBarSideContext.Provider>
  )
}

/** The side of the window that the tab bar is at, or null when it's at the bottom. */
export const useTabBarSide = () => useContext(TabBarSideContext)

/**
 * How much of the left and right of the window the tab bar and the safe areas cover together.
 *
 * For use outside of screens: inside of them `ScreenWrapper` has already left this room free.
 */
export const useTabBarSideInsets = () => {
  const { left, right } = useSafeAreaInsets()
  const side = useTabBarSide()

  return {
    left: side === "left" ? Math.max(left, SIDE_TABS_WIDTH) : left,
    right: side === "right" ? Math.max(right, SIDE_TABS_WIDTH) : right,
  }
}

/** Where a popover that points at the tab bar has room. */
export const useTabBarPopoverPlacement = () => {
  const side = useTabBarSide()

  if (side === "right") {
    return "left"
  }

  return side === "left" ? "right" : "top"
}
