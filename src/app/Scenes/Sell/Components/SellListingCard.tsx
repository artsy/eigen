import { Flex, Image, Text } from "@artsy/palette-mobile"
import { SellListingCard_artwork$key } from "__generated__/SellListingCard_artwork.graphql"
import { SellListingCard_resaleSubmission$key } from "__generated__/SellListingCard_resaleSubmission.graphql"
import { graphql, useFragment } from "react-relay"

const IMAGE_WIDTH = 48
const IMAGE_HEIGHT = 64

interface SellListingCardProps {
  artwork: SellListingCard_artwork$key
  resaleSubmission: SellListingCard_resaleSubmission$key
}

/** The work as it was submitted for sale, with its asking price */
export const SellListingCard: React.FC<SellListingCardProps> = (props) => {
  const { artistNames, title, date, image } = useFragment(artworkFragment, props.artwork)
  const { priceListed } = useFragment(resaleSubmissionFragment, props.resaleSubmission)

  return (
    <Flex flexDirection="row" gap={1} p={2} bg="mono5">
      {image?.url ? (
        <Image src={image.url} width={IMAGE_WIDTH} height={IMAGE_HEIGHT} />
      ) : (
        <Flex width={IMAGE_WIDTH} height={IMAGE_HEIGHT} bg="mono10" />
      )}

      <Flex flex={1}>
        <Text variant="sm">{artistNames}</Text>
        <Text variant="sm" color="mono60">
          {title}
          {date ? `, ${date}` : ""}
        </Text>
        {!!priceListed?.display && <Text variant="sm">{priceListed.display}</Text>}
      </Flex>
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
    priceListed {
      display
    }
  }
`
