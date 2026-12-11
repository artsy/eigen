import { SellWorkCard_artwork$key } from "__generated__/SellWorkCard_artwork.graphql"
import { SellArtworkPreview } from "app/Components/SellArtworkPreview/SellArtworkPreview"
import { getSellChannel } from "app/Scenes/Sell/utils/getSellChannel"
import { ResaleSubmissionWithChannel } from "app/Scenes/Sell/utils/resaleSubmission"
import { graphql, useFragment } from "react-relay"

const THUMBNAIL_SIZE = 80

interface SellWorkCardProps {
  artwork: SellWorkCard_artwork$key
  resaleSubmission: ResaleSubmissionWithChannel
}

export const SellWorkCard: React.FC<SellWorkCardProps> = ({ artwork, resaleSubmission }) => {
  const { artistNames, title, date, image } = useFragment(fragment, artwork)
  const channel = getSellChannel(resaleSubmission.channel)
  const status =
    channel.kind === "AUCTION"
      ? "To be reviewed by a specialist"
      : resaleSubmission.recommendedPriceRange &&
        `Estimated Value: ${resaleSubmission.recommendedPriceRange}`

  return (
    <SellArtworkPreview
      imageURL={image?.squareURL}
      thumbnailSize={THUMBNAIL_SIZE}
      artistNames={artistNames}
      title={title}
      date={date}
      status={status}
      channel={channel.kind}
    />
  )
}

const fragment = graphql`
  fragment SellWorkCard_artwork on Artwork {
    artistNames
    title
    date
    image(includeAll: false) {
      squareURL: url(version: "square")
    }
  }
`
