import { Screen } from "@artsy/palette-mobile"
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs"
import { useNavigation } from "@react-navigation/native"
import { RetryErrorBoundary } from "app/Components/RetryErrorBoundary"
import { internal_navigationRef } from "app/Navigation/navigationRef"
import { moduleDefinitions } from "app/Navigation/utils/moduleDefinitions"
import { MotiView } from "moti"
import { memo, useEffect } from "react"
import { StyleProp, ViewStyle } from "react-native"
import { useAnimatedStyle, useSharedValue } from "react-native-reanimated"
import type { AppModule } from "app/Navigation/routes"

export interface ScreenWrapperProps {
  readonly hidesBottomTabs?: boolean
}

/**
 * This component wraps all screens we have in the app.
 */
export const ScreenWrapper: React.FC<React.PropsWithChildren<ScreenWrapperProps>> = memo(
  ({ hidesBottomTabs: hidesBottomTabsProp = false, children }) => {
    // We don't have the bottom tabs context on modal screens
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const tabBarHeight = hidesBottomTabsProp ? 0 : useBottomTabBarHeight()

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
      <Screen.SafeAreaSides>
        <RetryErrorBoundary>
          <MotiView style={animatedStyles as StyleProp<ViewStyle>}>{children}</MotiView>
        </RetryErrorBoundary>
      </Screen.SafeAreaSides>
    )
  }
)
