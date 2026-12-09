import type { NavigationContainerRef } from "@react-navigation/native"

/**
 * The app's root navigation container. It lives in its own file so that `navigate` and other
 * helpers can reach it without importing `Navigation.tsx`, which imports every screen.
 */
export const internal_navigationRef = { current: null as NavigationContainerRef<any> | null }
