import { useColor } from "@artsy/palette-mobile"
import { WindowModal } from "app/Components/Modals/WindowModal"
import {
  ImageCarouselContext,
  ImageCarouselMedia,
} from "app/Scenes/Artwork/Components/ImageCarousel/ImageCarouselContext"
import { ImageCarouselVimeoVideo } from "app/Scenes/Artwork/Components/ImageCarousel/ImageCarouselVimeoVideo"
import { useAnimatedValue } from "app/Scenes/Artwork/Components/ImageCarousel/useAnimatedValue"
import { clamp } from "lodash"
import React, { useCallback, useContext, useEffect, useMemo, useState } from "react"
import {
  Animated,
  Easing,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  useWindowDimensions,
} from "react-native"
import { ImageCarouselCloseButton } from "./ImageCarouselCloseButton"
import { ImageZoomView } from "./ImageZoomView"
import { IndexIndicator } from "./IndexIndicator"
import { StatusBarOverlay } from "./StatusBarOverlay"
import { VerticalSwipeToDismiss } from "./VerticalSwipeToDismiss"
import { useSpringFade } from "./useSpringFade"

export const ImageCarouselFullScreen = () => {
  const screenDimensions = useWindowDimensions()
  const { media, dispatch, fullScreenState, imageIndex } = useContext(ImageCarouselContext)
  fullScreenState.useUpdates()
  // a new width gets a new list, on the same picture
  const initialScrollIndex = useMemo(() => imageIndex.current, [screenDimensions.width, imageIndex])

  const onClose = useCallback(() => {
    if (fullScreenState.current === "entered") {
      dispatch({ type: "FULL_SCREEN_DISMISSED" })
    }
  }, [])

  // update the imageIndex on scroll
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      // iOS lets the list bounce past either end, so the raw index can be -1 or media.length
      const nextImageIndex = clamp(
        Math.round(e.nativeEvent.contentOffset.x / screenDimensions.width),
        0,
        media.length - 1
      )
      if (fullScreenState.current === "entered" && nextImageIndex !== imageIndex.current) {
        dispatch({ type: "IMAGE_INDEX_CHANGED", nextImageIndex })
      }
    },
    [screenDimensions, media.length]
  )

  const zoomViewRefs: Array<ImageZoomView | null> = useMemo(() => [], [])

  const mainOpacity = useAnimatedValue(1)

  const [ensureNoFlicker, setEnsureNoFlicker] = useState(false)

  useEffect(() => {
    if (fullScreenState.current === "exiting") {
      Animated.timing(mainOpacity, {
        duration: 200,
        toValue: 0,
        useNativeDriver: true,
        easing: Easing.ease,
      }).start(() => {
        setEnsureNoFlicker(true)
        // reset zoom after opacity reaches 0 so the snap is invisible,
        // but before FULL_SCREEN_FINISHED_EXITING so refs are still valid
        for (let i = 0; i < media.length; i++) {
          zoomViewRefs[i]?.syncResetZoom()
        }
        setTimeout(() => dispatch({ type: "FULL_SCREEN_FINISHED_EXITING" }), 16)
      })
    }
  }, [fullScreenState.current])

  return (
    // on mount we want the modal to be visible instantly and handle transitions elsewhere ourselves
    // on unmount we use it's built-in fade transition
    <WindowModal
      fullBleed
      transparent
      animationType="none"
      hardwareAccelerated
      supportedOrientations={["landscape", "portrait"]}
    >
      <Animated.View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          flex: 1,
          opacity: ensureNoFlicker ? 0 : mainOpacity,
        }}
      >
        <WhiteUnderlay />
        <VerticalSwipeToDismiss onClose={onClose}>
          <FlatList<ImageCarouselMedia>
            key={screenDimensions.width}
            data={media}
            horizontal
            showsHorizontalScrollIndicator={false}
            scrollEnabled={media.length > 1 && fullScreenState.current === "entered"}
            snapToInterval={screenDimensions.width}
            keyExtractor={(item, index) => `${item.url}-${index}`}
            decelerationRate="fast"
            initialScrollIndex={initialScrollIndex}
            getItemLayout={(_, index) => ({
              index,
              offset: index * screenDimensions.width,
              length: screenDimensions.width,
            })}
            onScroll={onScroll}
            onMomentumScrollEnd={() => {
              // reset the zooms of all non-visible zoom views when the horizontal carousel comes to a stop
              for (let i = 0; i < media.length; i++) {
                if (i !== imageIndex.current) {
                  zoomViewRefs[i]?.resetZoom()
                }
              }
            }}
            renderItem={({ item, index }) => {
              if (item.__typename === "Video") {
                return (
                  <ImageCarouselVimeoVideo
                    index={index}
                    width={screenDimensions.width}
                    height={screenDimensions.height}
                    vimeoUrl={item.url}
                  />
                )
              }
              return (
                <ImageZoomView
                  image={item}
                  index={index}
                  ref={(ref) => {
                    zoomViewRefs[index] = ref
                  }}
                />
              )
            }}
          />
        </VerticalSwipeToDismiss>
        <StatusBarOverlay />
        <ImageCarouselCloseButton onClose={onClose} />
        <IndexIndicator />
      </Animated.View>
    </WindowModal>
  )
}

/**
 * Used as a backdrop to the full screen image carousel.
 * fades in at the same time as the shared element transition
 * is playing
 */
const WhiteUnderlay: React.FC = () => {
  const opacity = useSpringFade("in")
  const color = useColor()

  return (
    <Animated.View
      style={{
        backgroundColor: color("mono0"),
        opacity,
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
      }}
    />
  )
}
