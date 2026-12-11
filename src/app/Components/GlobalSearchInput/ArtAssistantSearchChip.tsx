import { ChevronRightIcon, SparklesMessageIcon } from "@artsy/icons/native"
import { Flex, Text, Touchable, quoteLeft, quoteRight } from "@artsy/palette-mobile"
import { useState } from "react"
import { StyleSheet } from "react-native"
import Animated, {
  Easing,
  runOnJS,
  SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated"

const ANIMATION_DURATION = 260

interface ArtAssistantSearchChipProps {
  onPress: () => void
  query: string
  /** Lets the chip collapse and expand. Without it, the chip always stays in place */
  isVisible?: SharedValue<boolean>
}

export const ArtAssistantSearchChip: React.FC<ArtAssistantSearchChipProps> = ({
  onPress,
  query,
  isVisible,
}) => {
  const height = useSharedValue(0)
  const progress = useSharedValue(1)
  // Keeps screen readers off the chip while it's collapsed and invisible
  const [isHidden, setIsHidden] = useState(false)

  useAnimatedReaction(
    () => isVisible?.get() ?? true,
    (visible, previous) => {
      if (previous !== null && visible !== previous) {
        progress.set(
          withTiming(visible ? 1 : 0, {
            duration: ANIMATION_DURATION,
            easing: Easing.out(Easing.cubic),
          })
        )
        runOnJS(setIsHidden)(!visible)
      }
    }
  )

  const animatedStyle = useAnimatedStyle(() => {
    if (!isVisible) {
      return {}
    }

    return {
      height: height.get() * progress.get(),
      opacity: progress.get(),
    }
  })

  return (
    <Animated.View
      style={[styles.container, animatedStyle]}
      accessibilityElementsHidden={isHidden}
      importantForAccessibility={isHidden ? "no-hide-descendants" : "auto"}
    >
      <Flex
        px={2}
        pb={2}
        // Taken out of the flow so the collapsing container can't squash it, which would make
        // it measure (and later expand back to) a partial height
        style={isVisible ? styles.measuredContent : undefined}
        onLayout={(event) => {
          height.set(event.nativeEvent.layout.height)
        }}
      >
        <Touchable
          accessibilityLabel={`Ask Art Assistant: ${quoteLeft}${query.trim()}${quoteRight}`}
          accessibilityRole="button"
          haptic="impactLight"
          onPress={onPress}
          testID="art-assistant-search-chip"
        >
          <Flex
            flexDirection="row"
            alignItems="center"
            gap={1}
            p={1}
            border="1px solid"
            borderColor="mono10"
            borderRadius={10}
          >
            <SparklesMessageIcon fill="blue100" width={24} height={24} />

            <Flex flex={1}>
              <Text variant="xs">Ask Art Assistant</Text>
              <Text variant="xs" color="mono60" numberOfLines={1}>
                {quoteLeft}
                {query.trim()}
                {quoteRight}
              </Text>
            </Flex>

            <ChevronRightIcon fill="mono100" />
          </Flex>
        </Touchable>
      </Flex>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
  },
  measuredContent: {
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
  },
})
