import { useCallback, useRef } from "react"
import { NativeScrollEvent, NativeSyntheticEvent } from "react-native"
import { useSharedValue } from "react-native-reanimated"

// How far the user has to scroll down before the element hides
export const HIDE_ON_SCROLL_THRESHOLD = 24
// Kept small so the element comes back as soon as the user starts scrolling up
export const SHOW_ON_SCROLL_THRESHOLD = 8

/**
 * Hides an element while the user scrolls down a list and brings it back when they scroll up or
 * reach the top. `isVisible` is a shared value, so toggling it doesn't re-render anything.
 */
export const useHideOnScroll = () => {
  const isVisible = useSharedValue(true)
  const lastOffset = useRef(0)
  // Distance scrolled in the current direction: positive going down, negative going up
  const distance = useRef(0)

  // Keeps the last offset: a list that animates back to the top after a reset would otherwise
  // look like it jumped down from 0 and hide the element straight away
  const reset = useCallback(() => {
    distance.current = 0
    isVisible.set(true)
  }, [isVisible])

  const onScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent
      const offset = contentOffset.y
      const maxOffset = contentSize.height - layoutMeasurement.height
      const delta = offset - lastOffset.current
      lastOffset.current = offset

      if (offset <= 0) {
        distance.current = 0
        isVisible.set(true)
        return
      }

      // Ignore the bounce past the end of the list, and the jump when the hidden element
      // gives its space to the list
      if (offset >= maxOffset) {
        return
      }

      if (Math.sign(delta) !== Math.sign(distance.current)) {
        distance.current = 0
      }
      distance.current += delta

      if (distance.current > HIDE_ON_SCROLL_THRESHOLD) {
        isVisible.set(false)
      } else if (distance.current < -SHOW_ON_SCROLL_THRESHOLD) {
        isVisible.set(true)
      }
    },
    [isVisible]
  )

  return { isVisible, onScroll, reset }
}
