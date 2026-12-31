import { ActionType, ContextModule, OwnerType, TappedPartnerCard } from "@artsy/cohesion"
import {
  Flex,
  Join,
  Skeleton,
  SkeletonBox,
  SkeletonText,
  Spacer,
  Text,
} from "@artsy/palette-mobile"
import { ArtAssistantPartnerRailQuery } from "__generated__/ArtAssistantPartnerRailQuery.graphql"
import { CardRailFlatList } from "app/Components/CardRail/CardRailFlatList"
import {
  ArtAssistantPartnerCard,
  PARTNER_CARD_IMAGE_HEIGHT,
  PARTNER_CARD_WIDTH,
} from "app/Scenes/ArtAssistant/Components/ArtAssistantPartnerCard"
import { extractNodes } from "app/utils/extractNodes"
import { withSuspense } from "app/utils/hooks/withSuspense"
import { ExtractNodeType } from "app/utils/relayHelpers"
import { graphql, useLazyLoadQuery } from "react-relay"
import { useTracking } from "react-tracking"

interface ArtAssistantPartnerRailProps {
  /** `internalID`s from the answer's partners section, in the order it chose. */
  partnerIDs: string[]
}

type Partner = ExtractNodeType<ArtAssistantPartnerRailQuery["response"]["partnersConnection"]>

const ReadyPartnerRail: React.FC<{ partners: Partner[] }> = ({ partners }) => {
  const { trackEvent } = useTracking()

  return (
    <Flex testID="art-assistant-partner-rail">
      <CardRailFlatList<Partner>
        data={partners}
        keyExtractor={(partner) => partner.internalID}
        renderItem={({ item }) => (
          <ArtAssistantPartnerCard
            partner={item}
            onPress={() => trackEvent(tracks.tappedPartner(item))}
          />
        )}
      />
    </Flex>
  )
}

const PartnerRailLoading: React.FC = () => (
  <Skeleton>
    <Flex flexDirection="row" ml={2} testID="art-assistant-partner-rail-loading">
      <Join separator={<Spacer x={2} />}>
        {Array.from({ length: 2 }).map((_, index) => (
          <Flex key={index}>
            <SkeletonBox height={PARTNER_CARD_IMAGE_HEIGHT} width={PARTNER_CARD_WIDTH} />
            <Spacer y={0.5} />
            <SkeletonText>Gallery name</SkeletonText>
          </Flex>
        ))}
      </Join>
    </Flex>
  </Skeleton>
)

const ArtAssistantPartnerRailQueryRenderer: React.FC<ArtAssistantPartnerRailProps> = withSuspense({
  Component: ({ partnerIDs }) => {
    const data = useLazyLoadQuery<ArtAssistantPartnerRailQuery>(
      partnerRailQuery,
      { partnerIDs, first: partnerIDs.length },
      { fetchPolicy: "store-or-network" }
    )
    const partners = extractNodes(data.partnersConnection).slice()
    const rankByID = new Map(partnerIDs.map((id, index) => [id, index]))

    // Gravity's batch endpoint answers with a set, not a sequence, so the answer's own ordering
    // -- the only relevance signal the cards carry -- is restored here.
    partners.sort(
      (firstPartner, secondPartner) =>
        (rankByID.get(firstPartner.internalID) ?? Number.MAX_SAFE_INTEGER) -
        (rankByID.get(secondPartner.internalID) ?? Number.MAX_SAFE_INTEGER)
    )

    if (partners.length === 0) {
      return <PartnerRailEmpty />
    }

    return <ReadyPartnerRail partners={partners} />
  },
  LoadingFallback: PartnerRailLoading,
  ErrorFallback: () => <PartnerRailError />,
})

const PartnerRailEmpty: React.FC = () => (
  <Text color="mono60" px={2} variant="xs" testID="art-assistant-partner-rail-empty">
    No matching galleries or museums found.
  </Text>
)

const PartnerRailError: React.FC = () => (
  <Text color="mono60" px={2} variant="xs" testID="art-assistant-partner-rail-error">
    Gallery and museum suggestions are unavailable.
  </Text>
)

export const ArtAssistantPartnerRail: React.FC<ArtAssistantPartnerRailProps> = ({ partnerIDs }) => {
  if (partnerIDs.length === 0) {
    return <PartnerRailEmpty />
  }

  return <ArtAssistantPartnerRailQueryRenderer partnerIDs={partnerIDs} />
}

const tracks = {
  // TODO: `TappedPartnerCard` has no position field, unlike the artwork and artist group events.
  tappedPartner: (partner: Partner): TappedPartnerCard => ({
    action: ActionType.tappedPartnerCard,
    context_module: ContextModule.artAssistantResults,
    context_screen_owner_type: OwnerType.artAssistant,
    destination_screen_owner_type: OwnerType.partner,
    destination_screen_owner_id: partner.internalID,
    destination_screen_owner_slug: partner.slug,
    type: "thumbnail",
  }),
}

const partnerRailQuery = graphql`
  query ArtAssistantPartnerRailQuery($partnerIDs: [String], $first: Int!) {
    partnersConnection(ids: $partnerIDs, first: $first) {
      edges {
        node {
          internalID
          slug
          ...ArtAssistantPartnerCard_partner
        }
      }
    }
  }
`
