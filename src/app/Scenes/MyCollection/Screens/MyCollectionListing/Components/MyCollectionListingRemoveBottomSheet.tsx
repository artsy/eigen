import { Button, Flex, Text, useColor, useSpace } from "@artsy/palette-mobile"
import { BottomSheetView } from "@gorhom/bottom-sheet"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
import { useSafeAreaInsets } from "react-native-safe-area-context"

interface MyCollectionListingRemoveBottomSheetProps {
  visible: boolean
  isMarketplace: boolean
  removing: boolean
  onConfirm: () => void
  onDismiss: () => void
}

export const MyCollectionListingRemoveBottomSheet: React.FC<
  MyCollectionListingRemoveBottomSheetProps
> = ({ visible, isMarketplace, removing, onConfirm, onDismiss }) => {
  const { bottom } = useSafeAreaInsets()
  const space = useSpace()
  const color = useColor()

  return (
    <AutomountedBottomSheetModal
      sentryName="MyCollectionListingRemoveBottomSheet"
      visible={visible}
      backgroundStyle={{ backgroundColor: color("mono0") }}
      onDismiss={onDismiss}
    >
      <BottomSheetView style={{ paddingHorizontal: space(2), paddingBottom: bottom + space(2) }}>
        <Flex pt={1} gap={2}>
          <Flex gap={1}>
            <Text variant="lg-display" textAlign="center">
              {isMarketplace ? "Remove this listing?" : "Withdraw this submission?"}
            </Text>
            <Text variant="sm" color="mono60" textAlign="center">
              {isMarketplace
                ? "The work stays in your collection but will no longer be listed for sale. You can list it again at any time."
                : "The work stays in your collection. Our specialists won’t review it unless you submit it again."}
            </Text>
          </Flex>

          <Flex gap={1}>
            <Button
              block
              haptic
              testID="confirm-remove-listing-button"
              variant="fillDark"
              disabled={removing}
              onPress={onConfirm}
            >
              {isMarketplace ? "Remove listing" : "Withdraw submission"}
            </Button>
            <Button block haptic variant="outline" disabled={removing} onPress={onDismiss}>
              {isMarketplace ? "Keep listing" : "Keep submission"}
            </Button>
          </Flex>
        </Flex>
      </BottomSheetView>
    </AutomountedBottomSheetModal>
  )
}
