import { Button, Flex, Text, useColor, useSpace } from "@artsy/palette-mobile"
import { BottomSheetView } from "@gorhom/bottom-sheet"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
import { useSafeAreaInsets } from "react-native-safe-area-context"

interface SellCertificateInfoBottomSheetProps {
  visible: boolean
  onDismiss: () => void
}

export const SellCertificateInfoBottomSheet: React.FC<SellCertificateInfoBottomSheetProps> = ({
  visible,
  onDismiss,
}) => {
  const { bottom } = useSafeAreaInsets()
  const space = useSpace()
  const color = useColor()

  return (
    <AutomountedBottomSheetModal
      sentryName="SellCertificateInfoBottomSheet"
      visible={visible}
      backgroundStyle={{ backgroundColor: color("mono0") }}
      onDismiss={onDismiss}
    >
      <BottomSheetView style={{ paddingHorizontal: space(2), paddingBottom: bottom + space(2) }}>
        <Flex pt={1} gap={2}>
          <Text variant="md">Certificate of Authenticity</Text>
          <Flex gap={2}>
            <Text variant="sm" color="mono60">
              A Certificate of Authenticity (COA) is a document that confirms a work is genuine.
              It’s usually issued by the artist, their studio or estate, or the gallery that first
              sold the work.
            </Text>
            <Text variant="sm" color="mono60">
              It typically includes the artist’s name, the title, year, medium and dimensions, and
              is often signed. Buyers value it as proof of provenance, so including it can help your
              work sell. If you don’t have one, you can still sell the work.
            </Text>
          </Flex>

          <Button block haptic variant="fillDark" onPress={onDismiss}>
            Got it
          </Button>
        </Flex>
      </BottomSheetView>
    </AutomountedBottomSheetModal>
  )
}
