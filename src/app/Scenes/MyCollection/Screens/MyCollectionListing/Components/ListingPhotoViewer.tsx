import { CloseIcon } from "@artsy/icons/native"
import { Flex, Image, Touchable } from "@artsy/palette-mobile"
import { ICON_HIT_SLOP } from "app/Components/constants"
import { Modal, Pressable, StyleSheet, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import Zoom from "react-native-zoom-reanimated"

interface ListingPhotoViewerProps {
  /** The photo to show. The viewer is closed while this is empty. */
  url: string | null
  onClose: () => void
}

export const ListingPhotoViewer: React.FC<ListingPhotoViewerProps> = ({ url, onClose }) => {
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()

  return (
    <Modal
      testID="listing-photo-viewer"
      visible={!!url}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Flex flex={1} alignItems="center" justifyContent="center">
        <Pressable
          accessibilityLabel="Close photo"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        >
          <Flex flex={1} bg="mono100" opacity={0.8} />
        </Pressable>

        {!!url && (
          // Zoom stretches to fill its parent, so this box sets its size
          <Flex width={width} height={width}>
            <Zoom maxScale={4}>
              <Image src={url} width={width} height={width} resizeMode="contain" />
            </Zoom>
          </Flex>
        )}

        <Flex position="absolute" top={insets.top + 10} right={20}>
          <Touchable
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={ICON_HIT_SLOP}
            onPress={onClose}
          >
            <CloseIcon fill="mono0" width={28} height={28} />
          </Touchable>
        </Flex>
      </Flex>
    </Modal>
  )
}
