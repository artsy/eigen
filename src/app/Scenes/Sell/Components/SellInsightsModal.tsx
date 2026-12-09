import { CloseIcon } from "@artsy/icons/native"
import { Flex, Separator, Text, Touchable, useSpace } from "@artsy/palette-mobile"
import { SellInsightsModal_artwork$key } from "__generated__/SellInsightsModal_artwork.graphql"
import { ICON_HIT_SLOP } from "app/Components/constants"
import { Modal, ScrollView } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { graphql, useFragment } from "react-relay"

const DEMAND_SCALE_MAX = 10
const PLACEHOLDER_HEIGHT = 150

interface SellInsightsModalProps {
  artwork: SellInsightsModal_artwork$key
  visible: boolean
  onDismiss: () => void
}

export const SellInsightsModal: React.FC<SellInsightsModalProps> = ({
  artwork,
  visible,
  onDismiss,
}) => {
  const { artistNames, marketPriceInsights } = useFragment(fragment, artwork)
  const { top, bottom } = useSafeAreaInsets()
  const space = useSpace()
  const artist = artistNames || "this artist"

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <Flex flex={1} bg="mono0" style={{ paddingTop: top }}>
        <Flex flexDirection="row" alignItems="center" justifyContent="space-between" px={2} py={1}>
          <Text variant="sm-display">Insights</Text>
          <Touchable
            accessibilityRole="button"
            accessibilityLabel="Close insights"
            hitSlop={ICON_HIT_SLOP}
            onPress={onDismiss}
          >
            <CloseIcon fill="mono100" />
          </Touchable>
        </Flex>
        <Separator />

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: space(2), paddingBottom: bottom + space(2) }}
        >
          <Flex pt={2} gap={2}>
            <Flex gap={1}>
              <Text variant="md">
                Insights about <Text color="blue100">{artist}</Text>
              </Text>
              <Text variant="xs" color="mono60">
                These insights combine your work’s price positioning with the broader auction market
                for{" "}
                <Text variant="xs" weight="medium" color="mono100">
                  {artist}
                </Text>
                , so you can see how demand and pricing trends support the estimate.
              </Text>
            </Flex>

            <Flex gap={1}>
              <Text variant="xs">Price ranges of comparable works by {artist}</Text>
              <Flex
                height={PLACEHOLDER_HEIGHT}
                bg="mono5"
                alignItems="center"
                justifyContent="center"
                px={2}
              >
                <Text variant="xs" color="mono60" textAlign="center">
                  Price ranges of comparable works are coming soon.
                </Text>
              </Flex>
            </Flex>

            {!!marketPriceInsights?.demandRank && (
              <DemandIndex
                demandRank={marketPriceInsights.demandRank}
                displayText={marketPriceInsights.demandRankDisplayText}
              />
            )}

            <Separator />
          </Flex>
        </ScrollView>
      </Flex>
    </Modal>
  )
}

const DemandIndex: React.FC<{ demandRank: number; displayText: string | null | undefined }> = ({
  demandRank,
  displayText,
}) => {
  const score = Number((demandRank * DEMAND_SCALE_MAX).toFixed(2))
  const percent = Math.min(score * 10, 100)
  // Matches My Collection, which never shows a rounded-up 10.0
  const scoreLabel = score.toFixed(1) === "10.0" ? "9.9" : score.toFixed(1)
  const textColor = score >= 7 ? "blue100" : "mono60"

  return (
    <Flex gap={1}>
      <Flex gap={0.5}>
        <Text variant="sm-display">Demand Index</Text>
        <Text variant="xs" color="mono60">
          Overall strength of demand for this artist and medium, based on the last 36 months of
          auction sale data.
        </Text>
      </Flex>

      <Flex>
        <Text variant="lg-display" color={textColor}>
          {scoreLabel}
        </Text>
        {!!displayText && (
          <Text variant="xs" color={textColor}>
            {displayText}
          </Text>
        )}
      </Flex>

      <Flex gap={1}>
        <Flex height={4} bg="mono10">
          <Flex height={4} width={`${percent}%`} bg="blue100" />
        </Flex>
        <Flex flexDirection="row" justifyContent="space-between">
          <Text variant="xxs" color="mono60">
            0.0
          </Text>
          <Text variant="xxs" color="mono60">
            {DEMAND_SCALE_MAX.toFixed(1)}
          </Text>
        </Flex>
      </Flex>
    </Flex>
  )
}

const fragment = graphql`
  fragment SellInsightsModal_artwork on Artwork {
    artistNames
    marketPriceInsights {
      demandRank
      demandRankDisplayText
    }
  }
`
