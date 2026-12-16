import { Flex, Text } from "@artsy/palette-mobile"
import { SellLocationFields_me$key } from "__generated__/SellLocationFields_me.graphql"
import { SellAddAddressModal } from "app/Scenes/Sell/Components/SellAddAddressModal"
import {
  SellAddNewAddressButton,
  SellSelectedAddress,
} from "app/Scenes/Sell/Components/SellAddressCard"
import { SellChooseAddressBottomSheet } from "app/Scenes/Sell/Components/SellChooseAddressBottomSheet"
import { SellLocationStore, isSellableAddress } from "app/Scenes/Sell/State/SellLocationStore"
import { extractNodes } from "app/utils/extractNodes"
import { SupportedSellChannel } from "app/utils/sellChannels"
import { sortBy } from "lodash"
import { useEffect, useMemo, useState } from "react"
import { graphql, useFragment } from "react-relay"

const LOCATION_HINTS: Record<SupportedSellChannel, string> = {
  AUCTION: "Your specialist uses this to plan collection and shipping.",
  MARKETPLACE: "We use this to estimate shipping and arrange pickup.",
}

interface SellLocationFieldsProps {
  me: SellLocationFields_me$key
  channelKind?: SupportedSellChannel
}

export const SellLocationFields: React.FC<SellLocationFieldsProps> = ({
  me,
  channelKind = "MARKETPLACE",
}) => {
  const data = useFragment(sellLocationFieldsFragment, me)
  const value = SellLocationStore.useStoreState((state) => state.address)
  const { setAddress, pickAddress } = SellLocationStore.useStoreActions((actions) => actions)
  // Only US addresses can be picked, so the others aren't shown
  const addresses = useMemo(
    () =>
      sortBy(extractNodes(data.addressConnection).filter(isSellableAddress), [
        (address) => !address.isDefault,
      ]),
    [data.addressConnection]
  )
  const [choosing, setChoosing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [savedAddressID, setSavedAddressID] = useState<string | null>(null)

  // Selects the default address on load, and a new address once it's back from the save
  useEffect(() => {
    const saved = addresses.find((address) => address.internalID === savedAddressID)
    const next = saved ?? (value ? null : addresses[0])

    if (saved) {
      setSavedAddressID(null)
    }
    if (next && next.internalID !== value?.internalID) {
      // An address the seller just added counts as their choice, the default doesn't
      ;(saved ? pickAddress : setAddress)(next)
    }
  }, [addresses, savedAddressID, value, setAddress, pickAddress])

  return (
    <Flex gap={1}>
      <Text variant="xs">Where is the work located?</Text>
      <Text variant="xs" color="mono60">
        {LOCATION_HINTS[channelKind]}
      </Text>

      <Flex mt={1} testID="sell-address-field">
        {value ? (
          <SellSelectedAddress address={value} onChange={() => setChoosing(true)} />
        ) : (
          <SellAddNewAddressButton label="Add address" onPress={() => setAdding(true)} />
        )}
      </Flex>

      <SellChooseAddressBottomSheet
        visible={choosing}
        addresses={addresses}
        value={value}
        onUse={(address) => {
          pickAddress(address)
          setChoosing(false)
        }}
        onAddNew={() => {
          setChoosing(false)
          setAdding(true)
        }}
        onDismiss={() => setChoosing(false)}
      />

      <SellAddAddressModal
        visible={adding}
        name={data.name}
        onDismiss={() => setAdding(false)}
        onSaved={setSavedAddressID}
      />
    </Flex>
  )
}

const sellLocationFieldsFragment = graphql`
  fragment SellLocationFields_me on Me {
    name
    addressConnection(first: 20) {
      edges {
        node {
          internalID
          name
          addressLine1
          addressLine2
          city
          region
          postalCode
          country
          isDefault
        }
      }
    }
  }
`
