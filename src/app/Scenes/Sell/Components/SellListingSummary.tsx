import { ChevronSmallDownIcon, ChevronSmallUpIcon } from "@artsy/icons/native"
import { Flex, Separator, Text, Touchable } from "@artsy/palette-mobile"
import { SellListingSummary_resaleSubmission$key } from "__generated__/SellListingSummary_resaleSubmission.graphql"
import { CONDITION_RATINGS } from "app/Scenes/Sell/Components/SellConditionRatingPicker"
import { SellOption } from "app/Scenes/Sell/Components/SellOptionCards"
import {
  COURIER_HANDOFF_OPTIONS,
  PACKAGING_OPTIONS,
  PACKER_OPTIONS,
} from "app/Scenes/Sell/Components/SellShippingQuestions"
import { SellSavedAddress } from "app/Scenes/Sell/State/SellLocationStore"
import { formatUSD, getListingPayout } from "app/utils/getListingPayout"
import { getSellChannelName } from "app/utils/sellChannels"
import { useState } from "react"
import { graphql, useFragment } from "react-relay"

interface SellListingSummaryProps {
  resaleSubmission: SellListingSummary_resaleSubmission$key
  address: SellSavedAddress | null
  phoneNumber?: string
}

/** The listing’s answers, collapsed until the seller opens them. An auction work has no price yet. */
export const SellListingSummary: React.FC<SellListingSummaryProps> = (props) => {
  const { channel, condition, priceListed, packaging, packer, courierHandoff } = useFragment(
    fragment,
    props.resaleSubmission
  )
  const [expanded, setExpanded] = useState(false)
  const Chevron = expanded ? ChevronSmallUpIcon : ChevronSmallDownIcon
  const askingPrice = priceListed?.major

  const channelRow: [string, string | undefined] = ["Channel", getSellChannelName(channel)]
  const conditionRow: [string, string | undefined] = [
    "Condition",
    titleOf(CONDITION_RATINGS, condition?.value),
  ]
  const addressText = props.address && formatAddress(props.address)

  const rows: [label: string, value: string | null | undefined][] =
    channel === "AUCTION"
      ? [channelRow, conditionRow, ["Location", addressText], ["Phone number", props.phoneNumber]]
      : [
          channelRow,
          conditionRow,
          ["Asking price", priceListed?.display],
          ["You’ll receive", askingPrice ? formatUSD(getListingPayout(askingPrice).payout) : null],
          ["Shipping", titleOf(COURIER_HANDOFF_OPTIONS, courierHandoff)],
          ["Packing", titleOf(PACKER_OPTIONS, packer)],
          ["Framing", titleOf(PACKAGING_OPTIONS, packaging)],
          ["Pickup location", addressText],
        ]

  return (
    <Flex>
      <Touchable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
      >
        <Flex flexDirection="row" justifyContent="space-between" alignItems="center" py={1}>
          <Text variant="sm" fontWeight="bold">
            Your Listing Summary
          </Text>
          <Chevron fill="mono100" />
        </Flex>
      </Touchable>

      {!!expanded &&
        rows
          .filter((row): row is [string, string] => !!row[1])
          .map(([label, value], index) => (
            <Flex key={label}>
              {index > 0 && <Separator borderColor="mono10" />}
              <Flex
                accessible
                accessibilityLabel={`${label}: ${value}`}
                flexDirection="row"
                justifyContent="space-between"
                gap={2}
                py={1}
              >
                <Text variant="sm" color="mono60">
                  {label}
                </Text>
                <Text variant="sm" textAlign="right" style={{ flexShrink: 1 }}>
                  {value}
                </Text>
              </Flex>
            </Flex>
          ))}
    </Flex>
  )
}

const titleOf = <T extends string>(options: SellOption<T>[], value: string | null | undefined) =>
  options.find((option) => option.value === value)?.title

const formatAddress = ({ addressLine1, city, region }: SellSavedAddress) =>
  [addressLine1, city, region].filter(Boolean).join(", ")

const fragment = graphql`
  fragment SellListingSummary_resaleSubmission on ResaleSubmission {
    channel
    condition {
      value
    }
    priceListed {
      major
      display
    }
    packaging
    packer
    courierHandoff
  }
`
