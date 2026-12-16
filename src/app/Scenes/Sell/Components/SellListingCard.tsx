import { Flex, Separator } from "@artsy/palette-mobile"
import { SellListingCard_artwork$key } from "__generated__/SellListingCard_artwork.graphql"
import { SellListingCard_resaleSubmission$key } from "__generated__/SellListingCard_resaleSubmission.graphql"
import { SellArtworkPreview } from "app/Components/SellArtworkPreview/SellArtworkPreview"
import { SellListingSummary } from "app/Scenes/Sell/Components/SellListingSummary"
import { SellSavedAddress } from "app/Scenes/Sell/State/SellLocationStore"
import { graphql, useFragment } from "react-relay"

const IMAGE_WIDTH = 48
const IMAGE_HEIGHT = 64

interface SellListingCardProps {
  artwork: SellListingCard_artwork$key
  resaleSubmission: SellListingCard_resaleSubmission$key
  address: SellSavedAddress | null
  phoneNumber?: string
}

/** The work as it was submitted for sale, with its asking price (none for an auction work) and a summary of the answers */
export const SellListingCard: React.FC<SellListingCardProps> = (props) => {
  const { artistNames, title, date, image } = useFragment(artworkFragment, props.artwork)
  const resaleSubmission = useFragment(resaleSubmissionFragment, props.resaleSubmission)
  const { channel, priceListed } = resaleSubmission
  const isAuction = channel === "AUCTION"

  return (
    <Flex p={2} pb={1} gap={1} bg="mono5">
      <SellArtworkPreview
        imageURL={image?.url}
        thumbnailSize={IMAGE_WIDTH}
        aspectRatio={IMAGE_WIDTH / IMAGE_HEIGHT}
        artistNames={artistNames}
        title={title}
        date={date}
        status={isAuction ? undefined : priceListed?.display}
        channel={isAuction ? undefined : channel}
      />

      <Separator borderColor="mono30" />

      <SellListingSummary
        resaleSubmission={resaleSubmission}
        address={props.address}
        phoneNumber={props.phoneNumber}
      />
    </Flex>
  )
}

const artworkFragment = graphql`
  fragment SellListingCard_artwork on Artwork {
    artistNames
    title
    date
    image(includeAll: false) {
      url(version: "medium")
    }
  }
`

const resaleSubmissionFragment = graphql`
  fragment SellListingCard_resaleSubmission on ResaleSubmission {
    channel
    priceListed {
      display
    }
    ...SellListingSummary_resaleSubmission
  }
`
