import { ContextModule, ScreenOwnerType } from "@artsy/cohesion"
import { ChevronRightIcon, SparklesMessageIcon } from "@artsy/icons/native"
import { Flex, Text, Touchable, quoteLeft, quoteRight, useColor } from "@artsy/palette-mobile"
import { BottomTabBarHeightContext } from "@react-navigation/bottom-tabs"
import { tappedArtAssistant } from "app/Components/GlobalSearchInput/artAssistantTracks"
import { useTabBarSide } from "app/Navigation/AuthenticatedRoutes/TabBarSideProvider"
import { useBottomTabsInset } from "app/Navigation/AuthenticatedRoutes/useBottomTabsInset"
import { GlobalStore } from "app/store/GlobalStore"
// eslint-disable-next-line no-restricted-imports
import { navigate } from "app/system/navigation/navigate"
import { useContext, useRef, useState } from "react"
import { StyleSheet, View, ViewInstance, useWindowDimensions } from "react-native"
import { KeyboardController, KeyboardStickyView } from "react-native-keyboard-controller"
import LinearGradient from "react-native-linear-gradient"
import Animated, {
  Easing,
  runOnJS,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"
import { useTracking } from "react-tracking"

const ANIMATION_DURATION = 250
const BORDER_RADIUS = 30
// The white fade behind the button, so the results don't run into it
const FADE_HEIGHT = 120
// Longer queries move to their own line, so more of them fits before it's cut off
const TWO_LINE_MIN_WORDS = 3

interface AskArtAssistantFloatingButtonProps {
  contextScreenOwnerType: ScreenOwnerType
  /** Slides the button out of view while false, e.g. while the user scrolls down the results */
  isVisible: SharedValue<boolean>
  /** The button shows only while there's a query */
  query: string
}

/**
 * Opens Art Assistant with the user's search query. Floats at the bottom of its container and
 * rides on top of the keyboard while it's open, so render it last, over the results.
 *
 * Keep it mounted while the query is empty. It measures where to float as soon as it mounts, and
 * by the time the user has typed a query the measurement is ready. Mounting it with the query
 * would leave it in the wrong place until the measurement arrives, which takes a while on a busy
 * JS thread.
 */
export const AskArtAssistantFloatingButton: React.FC<AskArtAssistantFloatingButtonProps> = ({
  contextScreenOwnerType,
  isVisible,
  query,
}) => {
  const { trackEvent } = useTracking()
  const color = useColor()
  const { height: windowHeight } = useWindowDimensions()
  const containerRef = useRef<ViewInstance>(null)
  // How far the button's resting place sits above the bottom of the screen, where the keyboard
  // rises from
  const [distanceFromScreenBottom, setDistanceFromScreenBottom] = useState<number | null>(null)
  // The search overlay reaches under the tab bar, so lift the button above it while the keyboard
  // is closed. Outside the tabs there's no tab bar to clear.
  const isInsideTabs = useContext(BottomTabBarHeightContext) !== undefined
  const bottomTabsInset = useBottomTabsInset()
  const tabBarOverlap = isInsideTabs
    ? Math.max(0, bottomTabsInset - (distanceFromScreenBottom ?? 0))
    : 0
  // With the tab bar at a side there's nothing below the button to cover it once it's out of view,
  // so it has to drop all the way out of the screen
  const isTabBarAtSide = !!useTabBarSide()
  const extraDrop = isTabBarAtSide ? tabBarOverlap + (distanceFromScreenBottom ?? 0) : 0
  const height = useSharedValue(0)
  const progress = useSharedValue(1)
  // Keeps taps and screen readers off the button while it's out of view
  const [isHidden, setIsHidden] = useState(false)

  useAnimatedReaction(
    () => isVisible.get(),
    (visible, previous) => {
      if (previous !== null && visible !== previous) {
        progress.set(
          withTiming(visible ? 1 : 0, { duration: ANIMATION_DURATION, easing: Easing.ease })
        )
        runOnJS(setIsHidden)(!visible)
      }
    }
  )

  // Drops by its full height, so the tab bar or the keyboard below covers it
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.get()) * (height.get() + extraDrop) }],
  }))
  // The fade goes with the button
  const fadeStyle = useAnimatedStyle(() => ({ opacity: progress.get() }))
  const colorScheme = GlobalStore.useAppState((state) => state.devicePrefs.colorScheme)

  const quotedQuery = `${quoteLeft}${query}${quoteRight}`
  const isLongQuery = query.split(/\s+/).length >= TWO_LINE_MIN_WORDS

  const handlePress = () => {
    trackEvent(
      tappedArtAssistant({
        contextModule: ContextModule.searchOverlay,
        contextScreenOwnerType,
        type: "chip",
      })
    )
    KeyboardController.dismiss()
    navigate("/art-assistant", { passProps: { initialPrompt: query, sendInitialPrompt: true } })
  }

  return (
    <View
      ref={containerRef}
      style={styles.container}
      pointerEvents="box-none"
      // The sticky view below moves with a transform, so measure this unmoved wrapper instead
      onLayout={() => {
        containerRef.current?.measureInWindow((_x, y, _width, layoutHeight) => {
          setDistanceFromScreenBottom(windowHeight - (y + layoutHeight))
        })
      }}
    >
      <KeyboardStickyView
        offset={{ closed: -tabBarOverlap, opened: distanceFromScreenBottom ?? 0 }}
        pointerEvents="box-none"
      >
        {!!query && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[
                styles.fade,
                fadeStyle,
                distanceFromScreenBottom === null && styles.unmeasured,
              ]}
            >
              <LinearGradient
                // Same as palette's Screen.BottomView: from transparent to the background colour
                colors={[
                  colorScheme === "dark" ? "rgba(0, 0, 0, 0)" : "rgba(255, 255, 255, 0)",
                  color("background"),
                ]}
                locations={[0, 0.55]}
                style={StyleSheet.absoluteFill}
              />
            </Animated.View>

            <Animated.View
              // Stays invisible until it knows where to float
              style={[animatedStyle, distanceFromScreenBottom === null && styles.unmeasured]}
              pointerEvents={isHidden ? "none" : "box-none"}
              accessibilityElementsHidden={isHidden}
              importantForAccessibility={isHidden ? "no-hide-descendants" : "auto"}
              onLayout={(event) => {
                height.set(event.nativeEvent.layout.height)
              }}
            >
              <Flex px={2} pb={1}>
                <Touchable
                  accessibilityLabel={`Ask Art Assistant about ${quotedQuery}`}
                  accessibilityRole="button"
                  haptic="impactLight"
                  onPress={handlePress}
                  style={styles.shadow}
                  testID="ask-art-assistant-floating-button"
                >
                  <Flex
                    flexDirection="row"
                    alignItems="center"
                    gap={1}
                    // A single line would be 42pt, short of the 44pt minimum tap target
                    minHeight={44}
                    px={2}
                    py={1}
                    backgroundColor="mono0"
                    border="1px solid"
                    borderColor="mono10"
                    borderRadius={BORDER_RADIUS}
                  >
                    <SparklesMessageIcon fill="blue100" width={24} height={24} />

                    <Flex flex={1} flexDirection={isLongQuery ? "column" : "row"}>
                      <Text variant="xs">Ask Art Assistant about{isLongQuery ? "" : " "}</Text>

                      {/* Cuts the query short, but keeps the closing quote */}
                      <Flex flexDirection="row" flexShrink={1}>
                        <Text variant="xs" color="mono60" numberOfLines={1} style={styles.shrink}>
                          {quoteLeft}
                          {query}
                        </Text>
                        <Text variant="xs" color="mono60">
                          {quoteRight}
                        </Text>
                      </Flex>
                    </Flex>

                    <ChevronRightIcon fill="mono100" width={18} height={18} />
                  </Flex>
                </Touchable>
              </Flex>
            </Animated.View>
          </>
        )}
      </KeyboardStickyView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    bottom: 0,
    left: 0,
    position: "absolute",
    right: 0,
  },
  fade: {
    bottom: 0,
    height: FADE_HEIGHT,
    left: 0,
    position: "absolute",
    right: 0,
  },
  unmeasured: {
    opacity: 0,
  },
  shrink: {
    flexShrink: 1,
  },
  shadow: {
    borderRadius: BORDER_RADIUS,
    boxShadow: "0px 2px 10px rgba(0, 0, 0, 0.08)",
  },
})
