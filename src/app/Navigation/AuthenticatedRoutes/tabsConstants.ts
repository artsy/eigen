import { PixelRatio } from "react-native"

// Kept out of Tabs.tsx so that screens can read these without importing the whole tab navigator.
export const BOTTOM_TABS_HEIGHT = PixelRatio.getFontScale() < 1.5 ? 65 : 85
// As wide as the strip that iOS keeps free for bars at a side
export const SIDE_TABS_WIDTH = 84
export const TAB_BAR_ANIMATION_DURATION = 300
