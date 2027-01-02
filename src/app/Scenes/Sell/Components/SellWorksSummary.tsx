import { HelpIcon } from "@artsy/icons/native"
import { Button, Flex, Separator, Text, Touchable, useSpace } from "@artsy/palette-mobile"
import { SellWorkCard_artwork$key } from "__generated__/SellWorkCard_artwork.graphql"
import { SellChannelsInfoBottomSheet } from "app/Scenes/Sell/Components/SellChannelsInfoBottomSheet"
import { SellStepIntro } from "app/Scenes/Sell/Components/SellStepIntro"
import { SellWorkCard } from "app/Scenes/Sell/Components/SellWorkCard"
import {
  AUCTION_WORKS_SUMMARY_DESCRIPTION,
  WORKS_SUMMARY_DESCRIPTION,
} from "app/Scenes/Sell/sellSteps"
import { getSellChannel } from "app/Scenes/Sell/utils/getSellChannel"
import { ResaleSubmissionWithChannel } from "app/Scenes/Sell/utils/resaleSubmission"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { useState } from "react"
import { ScrollView } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

export interface SellWorksSummaryWork {
  artwork: SellWorkCard_artwork$key & { readonly internalID: string }
  resaleSubmission: ResaleSubmissionWithChannel
}

interface SellWorksSummaryProps {
  works: readonly SellWorksSummaryWork[]
  onStartSelling: (work: SellWorksSummaryWork) => void
}

export const SellWorksSummary: React.FC<SellWorksSummaryProps> = ({ works, onStartSelling }) => {
  const { bottom } = useSafeAreaInsets()
  const space = useSpace()
  const [showChannelsInfo, setShowChannelsInfo] = useState(false)
  const enableMarketplaceChannel = useFeatureFlag("AREnableSellMarketplaceChannel")

  return (
    <>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space(2), paddingBottom: bottom + space(2) }}
      >
        <SellStepIntro
          stepName="SelectWorks"
          description={
            enableMarketplaceChannel ? WORKS_SUMMARY_DESCRIPTION : AUCTION_WORKS_SUMMARY_DESCRIPTION
          }
        />

        {!!enableMarketplaceChannel && (
          <Flex flexDirection="row" alignItems="center" gap={0.5} mb={2}>
            <Text variant="sm">Why different sales channels?</Text>
            <Touchable
              accessibilityRole="button"
              accessibilityLabel="About sales channels"
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => setShowChannelsInfo(true)}
            >
              <HelpIcon fill="mono60" />
            </Touchable>
          </Flex>
        )}

        {works.map((work) => (
          <SellWorksSummaryRow key={work.artwork.internalID} {...work} onStart={onStartSelling} />
        ))}
      </ScrollView>

      {!!enableMarketplaceChannel && !!showChannelsInfo && (
        <SellChannelsInfoBottomSheet visible onDismiss={() => setShowChannelsInfo(false)} />
      )}
    </>
  )
}

const SellWorksSummaryRow: React.FC<
  SellWorksSummaryWork & { onStart: (work: SellWorksSummaryWork) => void }
> = ({ artwork, resaleSubmission, onStart }) => {
  return (
    <Flex gap={1} mb={2}>
      <SellWorkCard artwork={artwork} resaleSubmission={resaleSubmission} />

      <Flex alignItems="flex-end">
        <Button
          size="small"
          haptic
          variant="fillDark"
          onPress={() => onStart({ artwork, resaleSubmission })}
        >
          {getSellChannel(resaleSubmission.channel).actionLabel}
        </Button>
      </Flex>

      <Separator mt={1} />
    </Flex>
  )
}
