import { Flex, Text } from "@artsy/palette-mobile"
import { ListingRow_resaleSubmission$key } from "__generated__/ListingRow_resaleSubmission.graphql"
import { SellArtworkPreview } from "app/Components/SellArtworkPreview/SellArtworkPreview"
import { ListingStatus } from "app/Scenes/MyCollection/Components/ListingStatus"
import { RouterLink } from "app/system/navigation/RouterLink"
import { graphql, useFragment } from "react-relay"

const THUMBNAIL_SIZE = 102

interface ListingRowProps {
  resaleSubmission: ListingRow_resaleSubmission$key
}

export const ListingRow: React.FC<ListingRowProps> = ({ resaleSubmission }) => {
  const data = useFragment(fragment, resaleSubmission)
  const { internalID, channel, priceListed, state, statusMessage, submittedArtwork } = data

  const askingPrice =
    channel === "MARKETPLACE" && priceListed?.display ? `${priceListed.display} asking price` : null

  return (
    <RouterLink
      accessibilityRole="button"
      to={`/my-collection/resale-submissions/${internalID}`}
      testID="my-collection-listing-row"
    >
      <Flex py={2} borderBottomWidth={1} borderBottomColor="mono10">
        <SellArtworkPreview
          imageURL={submittedArtwork?.image?.url}
          thumbnailSize={THUMBNAIL_SIZE}
          aspectRatio={submittedArtwork?.image?.aspectRatio}
          blurhash={submittedArtwork?.image?.blurhash}
          artistNames={submittedArtwork?.artistNames}
          title={submittedArtwork?.title}
          date={submittedArtwork?.date}
          titleNumberOfLines={1}
          status={
            <>
              <ListingStatus state={state} statusMessage={statusMessage} />

              {!!askingPrice && (
                <Text variant="xs" color="mono60">
                  {askingPrice}
                </Text>
              )}
            </>
          }
          channel={channel}
        />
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
    state
    statusMessage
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
