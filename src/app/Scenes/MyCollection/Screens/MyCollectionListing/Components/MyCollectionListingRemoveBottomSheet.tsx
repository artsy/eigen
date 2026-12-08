import { Button, Flex, Text, useColor, useSpace } from "@artsy/palette-mobile"
import { BottomSheetView } from "@gorhom/bottom-sheet"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
import { useSafeAreaInsets } from "react-native-safe-area-context"

const COPY = {
  remove: {
    title: "Remove this listing?",
    message:
      "The work stays in your collection but will no longer be listed for sale. You can list it again at any time.",
    confirm: "Remove listing",
    keep: "Keep listing",
  },
  withdraw: {
    title: "Withdraw this submission?",
    message:
      "The work stays in your collection and won’t be considered for auction. You can submit it again at any time.",
    confirm: "Withdraw submission",
    keep: "Keep submission",
  },
}

interface MyCollectionListingRemoveBottomSheetProps {
  /** A submission in auction review is withdrawn rather than removed */
  action?: keyof typeof COPY
  visible: boolean
  removing: boolean
  onConfirm: () => void
  onDismiss: () => void
}

export const MyCollectionListingRemoveBottomSheet: React.FC<
  MyCollectionListingRemoveBottomSheetProps
> = ({ action = "remove", visible, removing, onConfirm, onDismiss }) => {
  const copy = COPY[action]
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
              {copy.title}
            </Text>
            <Text variant="sm" color="mono60" textAlign="center">
              {copy.message}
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
              {copy.confirm}
            </Button>
            <Button block haptic variant="outline" disabled={removing} onPress={onDismiss}>
              {copy.keep}
            </Button>
          </Flex>
        </Flex>
      </BottomSheetView>
    </AutomountedBottomSheetModal>
  )
}
