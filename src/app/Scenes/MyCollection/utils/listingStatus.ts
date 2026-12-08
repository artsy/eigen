import { Color } from "@artsy/palette-mobile"
import { ResaleSubmissionState } from "__generated__/ListingRow_resaleSubmission.graphql"

// Step 2 asks for these. Gravity names the price `price_listed_minor`
const STEP_2_REQUIREMENTS = ["condition", "price_listed_minor"]

interface ListingStatusInput {
  state: ResaleSubmissionState
  statusMessage: string
  missingRequirements: readonly string[]
  priceListed: { display: string | null | undefined } | null | undefined
}

export interface ListingStatus {
  label: string
  dotColor?: Color
  /** What happens next, shown under the status */
  detail?: string
}

/** The listing’s status as the Listings tab shows it */
export const getListingStatus = ({
  state,
  statusMessage,
  missingRequirements,
  priceListed,
}: ListingStatusInput): ListingStatus => {
  switch (state) {
    case "ACCEPTED": {
      const step = missingRequirements.some((requirement) =>
        STEP_2_REQUIREMENTS.includes(requirement)
      )
        ? 2
        : 3
      return { label: `In progress · Step ${step} of 3`, dotColor: "blue100" }
    }
    case "AUCTION_REVIEW":
      return {
        label: "In review",
        dotColor: "orange100",
        detail: "Specialist review · up to 5 days",
      }
    case "LISTED":
      return {
        label: "Live on Artsy",
        dotColor: "green100",
        detail: priceListed?.display ? `${priceListed.display} asking price` : undefined,
      }
    case "REJECTED":
      return { label: statusMessage, dotColor: "red100" }
    case "CANCELED":
      return { label: statusMessage, dotColor: "mono30" }
    default:
      return { label: statusMessage }
  }
}
