import { Button, Color, Flex, Image, Text } from "@artsy/palette-mobile"
import {
  ListingRow_resaleSubmission$key,
  ResaleSubmissionState,
} from "__generated__/ListingRow_resaleSubmission.graphql"
import { RouterLink } from "app/system/navigation/RouterLink"
// eslint-disable-next-line no-restricted-imports
import { navigate } from "app/system/navigation/navigate"
import { getSellChannelName } from "app/utils/sellChannels"
import { graphql, useFragment } from "react-relay"

const IMAGE_WIDTH = 102
const STATE_DOT_SIZE = 8

// Metaphysics says “Submitted” for both auction review and listed works, so the state picks the
// label. Rejected and canceled listings show the server’s message.
const STATUSES: Partial<
  Record<ResaleSubmissionState, { label?: string; dotColor: Color; detail?: string }>
> = {
  ACCEPTED: { label: "In progress", dotColor: "blue100" },
  AUCTION_REVIEW: {
    label: "In review",
    dotColor: "orange100",
    detail: "Specialist review · up to 5 days",
  },
  LISTED: { label: "Live on Artsy", dotColor: "green100" },
  REJECTED: { dotColor: "red100" },
  CANCELED: { dotColor: "mono30" },
}

interface ListingRowProps {
  resaleSubmission: ListingRow_resaleSubmission$key
}

export const ListingRow: React.FC<ListingRowProps> = ({ resaleSubmission }) => {
  const data = useFragment(fragment, resaleSubmission)
  const { internalID, isEditable, state, statusMessage, channel, priceListed, submittedArtwork } =
    data

  const status = STATUSES[state]
  const detail =
    state === "LISTED" && priceListed?.display
      ? `${priceListed.display} asking price`
      : status?.detail
  const channelLabel = getSellChannelName(channel)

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
          {!!channelLabel && (
            <Flex flexDirection="row" mb={1}>
              <Flex bg="mono5" borderRadius={50} px={1} py={0.5}>
                <Text variant="xxs">{channelLabel}</Text>
              </Flex>
            </Flex>
          )}

          <Flex gap={0.5}>
            <Text variant="sm-display" weight="medium">
              {submittedArtwork?.artistNames}
            </Text>

            <Text variant="xs" color="mono60" numberOfLines={1}>
              {submittedArtwork?.title}
              {submittedArtwork?.date ? `, ${submittedArtwork.date}` : ""}
            </Text>

            <Flex flexDirection="row" alignItems="center" gap={0.5}>
              {!!status && (
                <Flex
                  width={STATE_DOT_SIZE}
                  height={STATE_DOT_SIZE}
                  borderRadius={STATE_DOT_SIZE / 2}
                  bg={status.dotColor}
                />
              )}
              <Text variant="xs">{status?.label ?? statusMessage}</Text>
            </Flex>

            {!!detail && (
              <Text variant="xs" color="mono60">
                {detail}
              </Text>
            )}
          </Flex>

          {!!isEditable && state === "ACCEPTED" && (
            <Flex flexDirection="row" mt={1}>
              <Button
                haptic
                size="small"
                variant="fillSuccess"
                onPress={() =>
                  navigate("/my-collection/sell", { passProps: { resaleSubmissionID: internalID } })
                }
              >
                Continue listing
              </Button>
            </Flex>
          )}
        </Flex>
      </Flex>
    </RouterLink>
  )
}

const fragment = graphql`
  fragment ListingRow_resaleSubmission on ResaleSubmission {
    internalID
    isEditable
    state
    statusMessage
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
