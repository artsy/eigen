import { CheckmarkIcon, CloseIcon } from "@artsy/icons/native"
import { Button, Flex, Text, Touchable, useColor, useSpace } from "@artsy/palette-mobile"
import { BottomSheetScrollView } from "@gorhom/bottom-sheet"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
import { ICON_HIT_SLOP } from "app/Components/constants"
import {
  SellAddNewAddressButton,
  SellAddressLines,
  addressLines,
} from "app/Scenes/Sell/Components/SellAddressCard"
import { fadedWhenDisabled } from "app/Scenes/Sell/Components/SellFormLayout"
import { SellSavedAddress } from "app/Scenes/Sell/State/SellLocationStore"
import { useEffect, useState } from "react"
import { useSafeAreaInsets } from "react-native-safe-area-context"

const INDICATOR_SIZE = 20

interface SellChooseAddressBottomSheetProps {
  visible: boolean
  /** The US addresses the seller can pick */
  addresses: readonly SellSavedAddress[]
  value: SellSavedAddress | null
  onUse: (address: SellSavedAddress) => void
  onAddNew: () => void
  onDismiss: () => void
}

export const SellChooseAddressBottomSheet: React.FC<SellChooseAddressBottomSheetProps> = ({
  visible,
  addresses,
  value,
  onUse,
  onAddNew,
  onDismiss,
}) => {
  const { bottom } = useSafeAreaInsets()
  const space = useSpace()
  const color = useColor()
  const [selectedID, setSelectedID] = useState(value?.internalID)

  // Each opening starts from the address step 3 holds, so a closed sheet's pick doesn't linger
  useEffect(() => {
    if (visible) {
      setSelectedID(value?.internalID)
    }
  }, [visible, value?.internalID])

  const selected = addresses.find((address) => address.internalID === selectedID)

  return (
    <AutomountedBottomSheetModal
      sentryName="SellChooseAddressBottomSheet"
      visible={visible}
      backgroundStyle={{ backgroundColor: color("mono0") }}
      onDismiss={onDismiss}
    >
      <BottomSheetScrollView
        contentContainerStyle={{ paddingHorizontal: space(2), paddingBottom: bottom + space(2) }}
      >
        <Flex pt={1} gap={2}>
          <Flex gap={0.5}>
            <Flex flexDirection="row" alignItems="center" justifyContent="space-between">
              <Text variant="md">Choose an address</Text>
              <Touchable
                accessibilityRole="button"
                accessibilityLabel="Close address list"
                hitSlop={ICON_HIT_SLOP}
                onPress={onDismiss}
              >
                <CloseIcon width={16} height={16} />
              </Touchable>
            </Flex>
            <Text variant="xs" color="mono60">
              You can only sell works located in the US for now, so addresses outside the US aren’t
              shown here.
            </Text>
          </Flex>

          <Flex gap={1} accessibilityRole="radiogroup">
            {addresses.map((address) => {
              const checked = address.internalID === selectedID

              return (
                <Touchable
                  key={address.internalID}
                  accessibilityRole="radio"
                  accessibilityState={{ checked }}
                  accessibilityLabel={addressLines(address).join(", ")}
                  onPress={() => setSelectedID(address.internalID)}
                >
                  <Flex
                    flexDirection="row"
                    p={2}
                    gap={1}
                    borderWidth={1}
                    borderColor={checked ? "blue100" : "mono10"}
                    borderRadius={4}
                  >
                    <SelectionIndicator checked={checked} />
                    <Flex flex={1}>
                      <SellAddressLines address={address} />
                    </Flex>
                  </Flex>
                </Touchable>
              )
            })}

            <SellAddNewAddressButton onPress={onAddNew} />
          </Flex>

          <Flex style={fadedWhenDisabled("fillSuccess", !selected)}>
            <Button
              block
              haptic
              variant="fillSuccess"
              disabled={!selected}
              onPress={() => selected && onUse(selected)}
            >
              Use this address
            </Button>
          </Flex>
        </Flex>
      </BottomSheetScrollView>
    </AutomountedBottomSheetModal>
  )
}

const SelectionIndicator: React.FC<{ checked: boolean }> = ({ checked }) =>
  checked ? (
    <Flex
      width={INDICATOR_SIZE}
      height={INDICATOR_SIZE}
      borderRadius={INDICATOR_SIZE / 2}
      bg="blue100"
      alignItems="center"
      justifyContent="center"
    >
      <CheckmarkIcon width={12} height={12} fill="mono0" />
    </Flex>
  ) : (
    <Flex
      width={INDICATOR_SIZE}
      height={INDICATOR_SIZE}
      borderRadius={INDICATOR_SIZE / 2}
      borderWidth={1}
      borderColor="mono30"
    />
  )
