import { EntityHeader, Text } from "@artsy/palette-mobile"
import { PartnerListItemShort_partner$key } from "__generated__/PartnerListItemShort_partner.graphql"
import { PartnerFollowButtonQueryRenderer } from "app/Components/PartnerFollowButton"
import { sortByDistance } from "app/Scenes/GalleriesForYou/helpers"
import { RouterLink } from "app/system/navigation/RouterLink"
import { extractNodes } from "app/utils/extractNodes"
import { Location, useLocation } from "app/utils/hooks/useLocation"
import { pluralize } from "app/utils/pluralize"
import React from "react"
import { graphql, useFragment } from "react-relay"

interface PartnerListItemShortProps {
  partner: PartnerListItemShort_partner$key
  disabledLocation?: boolean
  disableNavigation?: boolean
  onPress?: () => void
  /** Renders the follow control as the bare plus/tick instead of palette's labelled FollowButton. */
  useAddToItinerary?: boolean
}

export const PartnerListItemShort: React.FC<PartnerListItemShortProps> = ({
  partner,
  onPress,
  disabledLocation,
  disableNavigation,
  useAddToItinerary,
}) => {
  const data = useFragment(fragment, partner)
  const { location } = useLocation({ disabled: !!disabledLocation })

  if (!data) {
    return null
  }

  const image = data.profile?.image?.url ?? undefined
  const locations = extractNodes(data.locationsConnection)
  const sortedLocations = location
    ? sortByDistance(locations as { coordinates?: Location }[], location)
    : locations

  return (
    <RouterLink
      to={data.href}
      disableNavigation={disableNavigation}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      <EntityHeader
        avatarSize="sm"
        name={data.name}
        initials={data.initials}
        imageUrl={image}
        meta={
          <>
            {!!sortedLocations[0] && (
              <Text variant="xs" color="mono60">
                {sortedLocations[0].city}
                {!!(sortedLocations.length > 1) &&
                  ` and ${sortedLocations.length - 1} more ${pluralize(
                    "location",
                    sortedLocations.length - 1
                  )}`}
              </Text>
            )}
          </>
        }
        RightButton={
          <PartnerFollowButtonQueryRenderer
            partnerID={data.internalID}
            variant={useAddToItinerary ? "icon" : "button"}
          />
        }
      />
    </RouterLink>
  )
}

const fragment = graphql`
  fragment PartnerListItemShort_partner on Partner {
    internalID @required(action: NONE)
    name @required(action: NONE)
    initials @required(action: NONE)
    href @required(action: NONE)

    profile {
      image {
        url(version: "small")
      }
    }
    locationsConnection(first: 20) {
      edges {
        node {
          city
          coordinates {
            lat
            lng
          }
        }
      }
    }
  }
`
