import { useColor } from "@artsy/palette-mobile"
import { WindowModal } from "app/Components/Modals/WindowModal"
import {
  ImageCarouselContext,
  ImageCarouselMedia,
} from "app/Scenes/Artwork/Components/ImageCarousel/ImageCarouselContext"
import { ImageCarouselVimeoVideo } from "app/Scenes/Artwork/Components/ImageCarousel/ImageCarouselVimeoVideo"
import { GlobalStore } from "app/store/GlobalStore"
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import {
  FlatList,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  useWindowDimensions,
} from "react-native"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { ImageCarouselCloseButton } from "./ImageCarouselCloseButton"
import { ImageZoomViewAndroid } from "./ImageZoomViewAndroid"
import { IndexIndicator } from "./IndexIndicator"

export const ImageCarouselFullScreenAndroid = () => {
  const screenDimensions = useWindowDimensions()
  const color = useColor()
  const { media, dispatch, fullScreenState, imageIndex } = useContext(ImageCarouselContext)
  fullScreenState.useUpdates()
  const { setIsDeepZoomModalVisible } = GlobalStore.actions.devicePrefs
  const [showBackButton, setShowBackButton] = useState(false)
  const listRef = useRef<FlatList<ImageCarouselMedia>>(null)
  // The modal is edge-to-edge on Android 15+, so it is taller than Dimensions' "window".
  // Size the pages from the modal's own layout instead.
  const [measuredPageSize, setMeasuredPageSize] = useState<{ width: number; height: number }>()
  const pageWidth = measuredPageSize?.width ?? screenDimensions.width
  const pageHeight = measuredPageSize?.height ?? screenDimensions.height
  // a new width gets a new list, on the same picture
  const initialScrollIndex = useMemo(() => imageIndex.current, [pageWidth, imageIndex])

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout
    setMeasuredPageSize({ width, height })
  }, [])

  const onClose = useCallback(() => {
    dispatch({ type: "FULL_SCREEN_DISMISSED" })
    setIsDeepZoomModalVisible(false)
  }, [])

  useEffect(() => {
    if (fullScreenState.current === "exiting") {
      requestAnimationFrame(() => {
        dispatch({ type: "FULL_SCREEN_FINISHED_EXITING" })
      })
    }
  }, [fullScreenState.current])

  const renderItem = useCallback(
    ({ item, index }: { item: ImageCarouselMedia; index: number }) => {
      if (item.__typename === "Video") {
        return (
          <ImageCarouselVimeoVideo
            index={index}
            width={pageWidth}
            height={pageHeight}
            vimeoUrl={item.url}
          />
        )
      }

      return (
        <ImageZoomViewAndroid
          image={item}
          index={index}
          width={pageWidth}
          height={pageHeight}
          parentScrollRef={listRef}
        />
      )
    },
    [pageWidth, pageHeight]
  )

  // Update the imageIndex on scroll
  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const nextImageIndex = Math.round(e.nativeEvent.contentOffset.x / pageWidth)
      if (fullScreenState.current === "entered" && nextImageIndex !== imageIndex.current) {
        dispatch({ type: "IMAGE_INDEX_CHANGED", nextImageIndex })
      }
    },
    [pageWidth]
  )

  return (
    // On mount we want the modal to be visible instantly and handle transitions elsewhere ourselves
    // on unmount we use it's built-in fade transition
    <WindowModal
      fullBleed
      transparent
      animationType="fade"
      hardwareAccelerated
      supportedOrientations={["landscape", "portrait"]}
      statusBarTranslucent
      // 👇 responsible for closing the modal on android back button press
      onRequestClose={onClose}
      onShow={() => setShowBackButton(true)}
    >
      {!!showBackButton && <ImageCarouselCloseButton onClose={onClose} />}

      <GestureHandlerRootView
        style={{ flex: 1, backgroundColor: color("mono0") }}
        onLayout={onLayout}
      >
        <FlatList<ImageCarouselMedia>
          ref={listRef}
          data={media}
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          horizontal
          keyExtractor={(item, index) => `${item.url}-${index}`}
          renderItem={renderItem}
          key={pageWidth}
          initialScrollIndex={initialScrollIndex}
          getItemLayout={(_, index) => ({
            index,
            offset: index * pageWidth,
            length: pageWidth,
          })}
          onScroll={onScroll}
          initialNumToRender={2}
        />
        <IndexIndicator />
      </GestureHandlerRootView>
    </WindowModal>
  )
}
