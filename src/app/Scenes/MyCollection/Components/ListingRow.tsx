import { Flex, Image, Text } from "@artsy/palette-mobile"
import { ListingRow_resaleSubmission$key } from "__generated__/ListingRow_resaleSubmission.graphql"
import { ListingChannelChip } from "app/Scenes/MyCollection/Components/ListingChannelChip"
import { RouterLink } from "app/system/navigation/RouterLink"
import { graphql, useFragment } from "react-relay"

const IMAGE_WIDTH = 102
interface ListingRowProps {
  resaleSubmission: ListingRow_resaleSubmission$key
}

export const ListingRow: React.FC<ListingRowProps> = ({ resaleSubmission }) => {
  const data = useFragment(fragment, resaleSubmission)
  const { internalID, channel, priceListed, submittedArtwork } = data

  const askingPrice =
    channel === "MARKETPLACE" && priceListed?.display ? `${priceListed.display} asking price` : null

  return (
    <RouterLink
      accessibilityRole="button"
      to={`/my-collection/resale-submissions/${internalID}`}
      testID="my-collection-listing-row"
    >
      <Flex flexDirection="row" mx={2} py={2} borderBottomWidth={1} borderBottomColor="mono10">
        {submittedArtwork?.image?.url ? (
          <Image
            src={submittedArtwork.image.url}
            width={IMAGE_WIDTH}
            aspectRatio={submittedArtwork.image.aspectRatio}
            blurhash={submittedArtwork.image.blurhash}
          />
        ) : (
          <Flex width={IMAGE_WIDTH} height={IMAGE_WIDTH} bg="mono10" />
        )}

        <Flex flex={1} ml={2}>
          <Flex mb={1}>
            <ListingChannelChip channel={channel} />
          </Flex>

          <Flex gap={0.5}>
            <Text variant="sm-display" weight="medium">
              {submittedArtwork?.artistNames}
            </Text>

            <Text variant="xs" color="mono60" numberOfLines={1}>
              {submittedArtwork?.title}
              {submittedArtwork?.date ? `, ${submittedArtwork.date}` : ""}
            </Text>

            {!!askingPrice && (
              <Text variant="xs" color="mono60">
                {askingPrice}
              </Text>
            )}
          </Flex>
        </Flex>
      </Flex>
    </RouterLink>
  )
}

const fragment = graphql`
  fragment ListingRow_resaleSubmission on ResaleSubmission {
    internalID
    channel
    priceListed {
      display
    }
    submittedArtwork {
      artistNames
      title
      date
      image {
        url(version: ["medium", "small"])
        aspectRatio
        blurhash
      }
    }
  }
`
