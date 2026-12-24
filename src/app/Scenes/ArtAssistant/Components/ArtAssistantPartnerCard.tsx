import { Flex, FollowButton, Text } from "@artsy/palette-mobile"
import { ArtAssistantPartnerCard_partner$key } from "__generated__/ArtAssistantPartnerCard_partner.graphql"
import { ImageWithFallback } from "app/Components/ImageWithFallback/ImageWithFallback"
import { RouterLink } from "app/system/navigation/RouterLink"
import { extractNodes } from "app/utils/extractNodes"
import { useFollowProfile } from "app/utils/mutations/useFollowProfile"
import { pluralize } from "app/utils/pluralize"
import { graphql, useFragment } from "react-relay"

/** The width of the artist cards in the neighbouring rail, so the next card peeks in. */
export const PARTNER_CARD_WIDTH = 295
/** The Galleries for You card's proportions. */
export const PARTNER_CARD_IMAGE_HEIGHT = PARTNER_CARD_WIDTH / 1.33

interface ArtAssistantPartnerCardProps {
  partner: ArtAssistantPartnerCard_partner$key
  onPress?: () => void
}

/**
 * Based on the Galleries for You `PartnerListItem`, at rail size: a wide profile image, the
 * partner's name and city, and a follow button.
 */
export const ArtAssistantPartnerCard: React.FC<ArtAssistantPartnerCardProps> = ({
  partner,
  onPress,
}) => {
  const { internalID, initials, locationsConnection, name, profile } = useFragment(
    fragment,
    partner
  )
  const locations = extractNodes(locationsConnection)

  const { followProfile, isInFlight } = useFollowProfile({
    id: profile?.id ?? "",
    internalID: profile?.internalID ?? "",
    isFollowed: !!profile?.isFollowed,
  })

  if (!profile) {
    return null
  }

  const imageURL = profile.image?.url
  const showInitials = !imageURL && !!initials

  return (
    <RouterLink to={`/partner/${internalID}`} onPress={onPress}>
      <Flex width={PARTNER_CARD_WIDTH}>
        <Flex>
          <ImageWithFallback
            src={imageURL}
            height={PARTNER_CARD_IMAGE_HEIGHT}
            width={PARTNER_CARD_WIDTH}
          />

          {!!showInitials && (
            <Flex
              position="absolute"
              top={0}
              left={0}
              width="100%"
              height="100%"
              alignItems="center"
              justifyContent="center"
            >
              <Text variant="lg-display">{initials}</Text>
            </Flex>
          )}
        </Flex>

        <Flex mt={0.5} justifyContent="space-between" flexDirection="row">
          <Flex mr={1} flexShrink={1}>
            <Text variant="sm" numberOfLines={1}>
              {name}
            </Text>
            {!!locations[0]?.city && (
              <Text variant="sm-display" color="mono60" numberOfLines={1}>
                {locations[0].city}
                {locations.length > 1 &&
                  ` and ${locations.length - 1} more ${pluralize(
                    "location",
                    locations.length - 1
                  )}`}
              </Text>
            )}
          </Flex>

          <Flex mt={0.5}>
            <FollowButton
              haptic
              isFollowed={!!profile.isFollowed}
              onPress={followProfile}
              disabled={isInFlight}
            />
          </Flex>
        </Flex>
      </Flex>
    </RouterLink>
  )
}

const fragment = graphql`
  fragment ArtAssistantPartnerCard_partner on Partner {
    internalID
    name
    initials
    locationsConnection(first: 20) {
      edges {
        node {
          city
        }
      }
    }
    profile {
      id
      internalID
      isFollowed
      image {
        url(version: "wide")
      }
    }
  }
`
