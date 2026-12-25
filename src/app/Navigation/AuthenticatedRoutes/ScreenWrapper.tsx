import { Screen } from "@artsy/palette-mobile"
import { useNavigation } from "@react-navigation/native"
import { RetryErrorBoundary } from "app/Components/RetryErrorBoundary"
import { useTabBarSideInsets } from "app/Navigation/AuthenticatedRoutes/TabBarSideProvider"
import { useBottomTabsInset } from "app/Navigation/AuthenticatedRoutes/useBottomTabsInset"
import { internal_navigationRef } from "app/Navigation/navigationRef"
import { moduleDefinitions } from "app/Navigation/utils/moduleDefinitions"
import { MotiView } from "moti"
import { memo, useEffect, useMemo } from "react"
import { StyleProp, ViewStyle } from "react-native"
import { useAnimatedStyle, useSharedValue } from "react-native-reanimated"
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context"
import type { AppModule } from "app/Navigation/routes"

export interface ScreenWrapperProps {
  readonly hidesBottomTabs?: boolean
}

/**
 * This component wraps all screens we have in the app.
 */
export const ScreenWrapper: React.FC<React.PropsWithChildren<ScreenWrapperProps>> = memo(
  ({ hidesBottomTabs: hidesBottomTabsProp = false, children }) => {
    const bottomTabsInset = useBottomTabsInset()
    // There is no tab bar on modal screens
    const tabBarHeight = hidesBottomTabsProp ? 0 : bottomTabsInset

    const insets = useSafeAreaInsets()
    const { left, right } = useTabBarSideInsets()
    const screenInsets = useMemo(
      () => (hidesBottomTabsProp ? insets : { ...insets, left, right }),
      [insets, left, right, hidesBottomTabsProp]
    )

    const hideAnimated = useSharedValue(hidesBottomTabsProp)

    const navigation = useNavigation()

    useEffect(() => {
      const unsubscribe = navigation.addListener("focus", () => {
        const nextRoute = internal_navigationRef.current?.getCurrentRoute()?.name

        const nextRoutehidesBottomTabs = !!(
          nextRoute && moduleDefinitions[nextRoute as AppModule]?.options?.hidesBottomTabs
        )

        // We need to remove the bottom padding before leaving the screen
        // So we don't get a blank view covering content when we come back to the screen
        hideAnimated.set(nextRoutehidesBottomTabs)
      })

      return unsubscribe
    }, [])

    const animatedStyles = useAnimatedStyle(() => ({
      flex: 1,
      paddingBottom: hideAnimated.get() ? 0 : tabBarHeight,
    }))

    return (
      <SafeAreaInsetsContext.Provider value={screenInsets}>
        <Screen.SafeAreaSides>
          <RetryErrorBoundary>
            <MotiView style={animatedStyles as StyleProp<ViewStyle>}>{children}</MotiView>
          </RetryErrorBoundary>
        </Screen.SafeAreaSides>
      </SafeAreaInsetsContext.Provider>
    )
  }
)
