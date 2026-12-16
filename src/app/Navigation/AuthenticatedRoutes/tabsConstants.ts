import { PixelRatio } from "react-native"

// Kept out of Tabs.tsx so that screens can read these without importing the whole tab navigator.
export const BOTTOM_TABS_HEIGHT = PixelRatio.getFontScale() < 1.5 ? 65 : 85
export const TAB_BAR_ANIMATION_DURATION = 300
