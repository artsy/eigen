import { Color, Flex, Text } from "@artsy/palette-mobile"
import { ResaleSubmissionState } from "__generated__/ListingRow_resaleSubmission.graphql"

const DOT_SIZE = 8

const DOT_COLORS: Partial<Record<ResaleSubmissionState, Color>> = {
  ACCEPTED: "blue100",
  AUCTION_REVIEW: "orange100",
  LISTED: "green100",
  REJECTED: "red100",
  CANCELED: "mono30",
}

interface ListingStatusProps {
  state: ResaleSubmissionState
  /** Metaphysics’ `statusMessage` for the submission */
  statusMessage: string
}

/** A dot coloured by state and Metaphysics’ status message, eg “Previously rejected” */
export const ListingStatus: React.FC<ListingStatusProps> = ({ state, statusMessage }) => {
  if (!statusMessage) {
    return null
  }

  const dotColor = DOT_COLORS[state]

  return (
    <Flex flexDirection="row" alignItems="center" gap={0.5}>
      {!!dotColor && (
        <Flex width={DOT_SIZE} height={DOT_SIZE} borderRadius={DOT_SIZE / 2} bg={dotColor} />
      )}
      <Text variant="xs">{statusMessage}</Text>
    </Flex>
  )
}
