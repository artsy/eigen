import { Flex, Text, Touchable } from "@artsy/palette-mobile"
import { SellPriceSection_artwork$key } from "__generated__/SellPriceSection_artwork.graphql"
import { MoneyInput } from "app/Components/Input/MoneyInput/MoneyInput"
import { SellFeeInfoBottomSheet } from "app/Scenes/Sell/Components/SellFeeInfoBottomSheet"
import { SellInfoBanner } from "app/Scenes/Sell/Components/SellInfoBanner"
import { SellInsightsModal } from "app/Scenes/Sell/Components/SellInsightsModal"
import { SellPayoutBreakdown } from "app/Scenes/Sell/Components/SellPayoutBreakdown"
import { SellConditionStore } from "app/Scenes/Sell/State/SellConditionStore"
import { useState } from "react"
import { graphql, useFragment } from "react-relay"

// Under US$1B, and well inside what Number holds exactly
const MAX_PRICE_LENGTH = "999,999,999".length
// Palette's default unit slot fits one or two characters and wraps "US$"
const UNIT_WIDTH = 70

interface SellPriceSectionProps {
  artwork: SellPriceSection_artwork$key
  /** From the resale submission; the recommendation is hidden without one */
  recommendedPriceRange: string | null
}

export const SellPriceSection: React.FC<SellPriceSectionProps> = ({
  artwork,
  recommendedPriceRange,
}) => {
  const data = useFragment(fragment, artwork)
  const { artistNames } = data
  const { rating, askingPrice } = SellConditionStore.useStoreState((state) => state)
  const setAskingPrice = SellConditionStore.useStoreActions((actions) => actions.setAskingPrice)
  const [showFeeInfo, setShowFeeInfo] = useState(false)
  const [showInsights, setShowInsights] = useState(false)
  // The price depends on the condition, so it waits for a rating
  const disabled = !rating

  return (
    <Flex gap={2}>
      <Flex gap={0.5}>
        <Text variant="md">Price</Text>
        {!!disabled && (
          <Text variant="xs" color="mono60">
            Pick a condition to set your price.
          </Text>
        )}
      </Flex>

      <Flex gap={2} opacity={disabled ? 0.3 : 1} pointerEvents={disabled ? "none" : "auto"}>
        {!!recommendedPriceRange && (
          <Flex gap={1}>
            <Flex bg="mono5" p={2} gap={0.5}>
              <Text variant="xs" color="mono60">
                Recommended price range
              </Text>
              <Text variant="lg-display" color="blue100">
                {recommendedPriceRange}
              </Text>
              {!!artistNames && (
                <Text variant="xs" color="mono60">
                  Based on comparable sales by {artistNames}
                </Text>
              )}
            </Flex>

            <SellInfoBanner>
              This range reflects recent sales of similar works to help you decide on your price.
              Final sales may vary.
            </SellInfoBanner>

            <Flex alignItems="flex-end">
              <Touchable
                // Opens the insights panel rather than another screen
                accessibilityRole="button"
                disabled={disabled}
                onPress={() => setShowInsights(true)}
              >
                <Text variant="xs" color="blue100" underline>
                  See more Insights {">"}
                </Text>
              </Touchable>
            </Flex>
          </Flex>
        )}

        <Flex gap={1}>
          <Text variant="sm">What’s your asking price?</Text>
          <MoneyInput
            currency="USD"
            allowCents={false}
            unit="US$"
            leftComponentWidth={UNIT_WIDTH}
            accessibilityLabel="Asking price"
            disabled={disabled}
            initialValues={{ amount: askingPrice }}
            maxLength={MAX_PRICE_LENGTH}
            onChange={({ amount }) => setAskingPrice(amount?.replace(/^0+/, "") ?? "")}
          />
        </Flex>

        <SellPayoutBreakdown
          askingPrice={askingPrice ? Number(askingPrice) : null}
          onFeeInfoPress={() => setShowFeeInfo(true)}
        />
      </Flex>

      <SellInsightsModal
        artwork={data}
        visible={showInsights}
        onDismiss={() => setShowInsights(false)}
      />
      <SellFeeInfoBottomSheet visible={showFeeInfo} onDismiss={() => setShowFeeInfo(false)} />
    </Flex>
  )
}

const fragment = graphql`
  fragment SellPriceSection_artwork on Artwork {
    artistNames
    ...SellInsightsModal_artwork
  }
`
