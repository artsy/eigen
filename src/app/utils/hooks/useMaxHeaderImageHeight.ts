import { NAVBAR_HEIGHT } from "@artsy/palette-mobile"
import { HeaderHeightContext } from "@react-navigation/elements"
import { useBottomTabsInset } from "app/Navigation/AuthenticatedRoutes/useBottomTabsInset"
import { useScreenDimensions } from "app/utils/hooks"
import { useContext } from "react"
import { PixelRatio } from "react-native"

/**
 * How tall the picture at the top of a page can be, so that the text that goes with it is in sight
 * without scrolling. An upright phone has more room than such a picture needs, but a window that is
 * wide and not very tall, like an open foldable or an iPad on its side, has less.
 *
 * @param textHeight the height to keep free for the text, at the default text size
 */
export const useMaxHeaderImageHeight = (textHeight: number) => {
  const { height, safeAreaInsets } = useScreenDimensions()
  // This is 0 on the pages that hide the navigator's header and have one from palette
  const navigatorHeaderHeight = useContext(HeaderHeightContext)
  const headerHeight = navigatorHeaderHeight || safeAreaInsets.top + NAVBAR_HEIGHT
  const bottomTabsInset = useBottomTabsInset()

  const pageHeight = height - headerHeight - bottomTabsInset

  // In a very short window, or with very large text, the picture still gets half of the page
  return Math.max(pageHeight - textHeight * PixelRatio.getFontScale(), pageHeight / 2)
}
