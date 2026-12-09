import { AddIcon } from "@artsy/icons/native"
import { Flex, Text, Touchable } from "@artsy/palette-mobile"
import { SellSavedAddress } from "app/Scenes/Sell/State/SellLocationStore"

/** The name and address on separate lines, eg “Sag Harbor, NY, 11963, US” last */
export const addressLines = (address: SellSavedAddress) =>
  [
    address.name,
    [address.addressLine1, address.addressLine2].filter(Boolean).join(", "),
    [address.city, address.region, address.postalCode, address.country].filter(Boolean).join(", "),
  ].filter((line): line is string => !!line)

export const SellAddressLines: React.FC<{ address: SellSavedAddress }> = ({ address }) => (
  <Flex flex={1}>
    {addressLines(address).map((line, index) => (
      <Text key={index} variant="xs">
        {line}
      </Text>
    ))}
  </Flex>
)

/** Step 3’s chosen address, with a link to choose another */
export const SellSelectedAddress: React.FC<{
  address: SellSavedAddress
  onChange: () => void
}> = ({ address, onChange }) => (
  <Flex
    flexDirection="row"
    p={2}
    gap={1}
    borderWidth={1}
    borderColor="blue100"
    borderRadius={4}
    testID="sell-selected-address"
  >
    <Flex flex={1} gap={0.5}>
      {!!address.isDefault && (
        <Text variant="xxs" color="mono60" caps>
          Default address
        </Text>
      )}
      <SellAddressLines address={address} />
    </Flex>

    <Touchable accessibilityRole="button" accessibilityLabel="Change address" onPress={onChange}>
      <Text variant="xs" underline>
        Change
      </Text>
    </Touchable>
  </Flex>
)

export const SellAddNewAddressButton: React.FC<{
  onPress: () => void
  /** “Add address” when the seller has none yet */
  label?: string
}> = ({ onPress, label = "Add new address" }) => (
  <Touchable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
    <Flex
      flexDirection="row"
      alignItems="center"
      p={2}
      gap={1}
      borderWidth={1}
      borderStyle="dashed"
      borderColor="mono30"
      borderRadius={4}
    >
      <AddIcon width={18} height={18} />
      <Text variant="sm-display">{label}</Text>
    </Flex>
  </Touchable>
)
