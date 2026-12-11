import { CloseIcon } from "@artsy/icons/native"
import { Flex, Image, Touchable } from "@artsy/palette-mobile"
import { ICON_HIT_SLOP } from "app/Components/constants"
import { Modal, useWindowDimensions } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

interface ListingPhotoViewerProps {
  /** The photo to show. The viewer is closed while this is empty. */
  url: string | null
  onClose: () => void
}

export const ListingPhotoViewer: React.FC<ListingPhotoViewerProps> = ({ url, onClose }) => {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()

  return (
    <Modal
      testID="listing-photo-viewer"
      visible={!!url}
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <Flex flex={1} bg="mono100" alignItems="center" justifyContent="center">
        {!!url && <Image src={url} width={width} height={height} resizeMode="contain" />}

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
