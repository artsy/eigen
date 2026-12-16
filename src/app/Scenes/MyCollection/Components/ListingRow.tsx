import { Button, Flex, Text } from "@artsy/palette-mobile"
import { ListingRow_resaleSubmission$key } from "__generated__/ListingRow_resaleSubmission.graphql"
import { SellArtworkPreview } from "app/Components/SellArtworkPreview/SellArtworkPreview"
import { ListingStatus } from "app/Scenes/MyCollection/Components/ListingStatus"
import { RouterLink } from "app/system/navigation/RouterLink"
// eslint-disable-next-line no-restricted-imports
import { navigate } from "app/system/navigation/navigate"
import { graphql, useFragment } from "react-relay"

const THUMBNAIL_SIZE = 102

interface ListingRowProps {
  resaleSubmission: ListingRow_resaleSubmission$key
}

export const ListingRow: React.FC<ListingRowProps> = ({ resaleSubmission }) => {
  const data = useFragment(fragment, resaleSubmission)
  const {
    internalID,
    channel,
    isEditable,
    missingRequirements,
    priceListed,
    state,
    statusMessage,
    submittedArtwork,
  } = data

  const canContinue = state === "ACCEPTED" && !!isEditable && missingRequirements.length > 0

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

              {!!canContinue && (
                <Flex flexDirection="row" mt={0.5}>
                  <Button
                    size="small"
                    haptic
                    onPress={() =>
                      navigate("/my-collection/sell", {
                        passProps: { resaleSubmissionID: internalID },
                      })
                    }
                  >
                    Continue submission
                  </Button>
                </Flex>
              )}
            </>
          }
          channel={channel}
          channelAbove
        />
      </Flex>
    </RouterLink>
  )
}

const fragment = graphql`
  fragment ListingRow_resaleSubmission on ResaleSubmission {
    internalID
    channel
    isEditable
    missingRequirements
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
