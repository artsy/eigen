import { useScreenDimensions } from "app/utils/hooks"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"

/** The narrowest a column can get before it stops being a comfortable phone page */
const MIN_COLUMN_WIDTH = 375

/**
 * True as soon as the window has room for two phone pages side by side and is wider than it is
 * tall. It asks for the size the window has right now, not for the kind of device, so it follows
 * a phone that opens, a tablet that turns and a window that gets resized.
 */
export const useTwoColumns = () => {
  const { width, height } = useScreenDimensions()
  const isEnabled = useFeatureFlag("AREnableArtworkTwoColumns")

  return isEnabled && width >= 2 * MIN_COLUMN_WIDTH && width > height
}
