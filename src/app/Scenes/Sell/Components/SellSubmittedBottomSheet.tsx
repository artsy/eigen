import { CheckmarkIcon } from "@artsy/icons/native"
import { Button, Flex, Text, Touchable, useColor, useSpace } from "@artsy/palette-mobile"
import { BottomSheetScrollView } from "@gorhom/bottom-sheet"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
// eslint-disable-next-line no-restricted-imports
import { goBack } from "app/system/navigation/navigate"
import { useSafeAreaInsets } from "react-native-safe-area-context"

const ICON_SIZE = 40

interface SellSubmittedBottomSheetProps {
  visible: boolean
  title: string
  message: string
  /** Shown between the message and the actions */
  children?: React.ReactNode
  /** The main button. Without one, “Return to My Collection” is the button. */
  action?: { label: string; onPress: () => void }
  onDismiss: () => void
}

export const SellSubmittedBottomSheet: React.FC<SellSubmittedBottomSheetProps> = ({
  visible,
  title,
  message,
  children,
  action,
  onDismiss,
}) => {
  const { bottom } = useSafeAreaInsets()
  const space = useSpace()
  const color = useColor()

  return (
    <AutomountedBottomSheetModal
      sentryName="SellSubmittedBottomSheet"
      visible={visible}
      backgroundStyle={{ backgroundColor: color("mono0") }}
      onDismiss={onDismiss}
    >
      {/* Scrolls once an open listing summary is taller than the screen */}
      <BottomSheetScrollView
        contentContainerStyle={{ paddingHorizontal: space(2), paddingBottom: bottom + space(2) }}
      >
        <Flex pt={1} gap={2}>
          <Flex gap={1} alignItems="center">
            <Flex
              width={ICON_SIZE}
              height={ICON_SIZE}
              borderRadius={ICON_SIZE / 2}
              bg="green10"
              alignItems="center"
              justifyContent="center"
            >
              <CheckmarkIcon fill="green100" />
            </Flex>
            <Text variant="lg-display" textAlign="center">
              {title}
            </Text>
            <Text variant="sm" color="mono60" textAlign="center">
              {message}
            </Text>
          </Flex>

          {children}

          {action ? (
            <Flex gap={1} alignItems="center">
              <Button block haptic onPress={action.onPress}>
                {action.label}
              </Button>
              <Touchable accessibilityRole="button" onPress={() => goBack()}>
                <Text variant="sm" underline py={0.5}>
                  Return to My Collection
                </Text>
              </Touchable>
            </Flex>
          ) : (
            <Button block haptic variant="fillDark" onPress={() => goBack()}>
              Return to My Collection
            </Button>
          )}
        </Flex>
      </BottomSheetScrollView>
    </AutomountedBottomSheetModal>
  )
}
