import { Box, Flex, Spacer } from "@artsy/palette-mobile"
import { ArtworkHeader_artwork$data } from "__generated__/ArtworkHeader_artwork.graphql"
import { useShareSheet } from "app/Components/ShareSheet/ShareSheetContext"
import {
  ExpiredOfferMessage,
  UnavailableOfferMessage,
} from "app/Scenes/Artwork/Components/ArtworkMessages"
import { Schema } from "app/utils/track"
import { guardFactory } from "app/utils/types/guardFactory"
import { isEmpty } from "lodash"
import { useState } from "react"
import { Dimensions } from "react-native"
import { createFragmentContainer, graphql } from "react-relay"
import { useTracking } from "react-tracking"
import { ArtworkActionsFragmentContainer as ArtworkActions } from "./ArtworkActions"
import { ArtworkTombstoneFragmentContainer as ArtworkTombstone } from "./ArtworkTombstone"
import { ImageCarouselFragmentContainer } from "./ImageCarousel/ImageCarousel"

interface ArtworkHeaderProps {
  artwork: ArtworkHeader_artwork$data
  refetchArtwork: () => void
  artworkOfferUnavailable?: boolean
  artworkOfferExpired?: boolean
}

export const CARD_HEIGHT = Dimensions.get("window").width >= 375 ? 340 : 290

export const ArtworkHeader: React.FC<ArtworkHeaderProps> = (props) => {
  const { trackEvent } = useTracking()
  const { showShareSheet } = useShareSheet()
  const { artwork, refetchArtwork, artworkOfferExpired, artworkOfferUnavailable } = props
  const [currentImageIndex, setCurrentImageIndex] = useState(0)

  const imageFigures = artwork.images.filter(guardFactory("__typename", "Image"))

  if (isEmpty(artwork)) {
    return null
  }

  return (
    <Box>
      {!!artworkOfferUnavailable && (
        <Flex mb={1}>
          <UnavailableOfferMessage />
        </Flex>
      )}
      {!!artworkOfferExpired && (
        <Flex mb={1}>
          <ExpiredOfferMessage />
        </Flex>
      )}
      <Spacer y={2} />
      <ImageCarouselFragmentContainer
        figures={artwork.figures}
        setVideoAsCover={artwork.isSetVideoAsCover ?? false}
        cardHeight={CARD_HEIGHT}
        onImageIndexChange={(imageIndex: number) => setCurrentImageIndex(imageIndex)}
      />

      <Flex alignItems="center" mt={2}>
        <ArtworkActions
          artwork={artwork}
          shareOnPress={() => {
            trackEvent({
              action_name: Schema.ActionNames.Share,
              action_type: Schema.ActionTypes.Tap,
              context_module: Schema.ContextModules.ArtworkActions,
            })
            showShareSheet({
              type: "artwork",
              slug: artwork.slug,
              artists: artwork.artists,
              internalID: artwork.internalID,
              currentImageIndex,
              title: artwork.title || "",
              href: artwork.href || "",
              images: imageFigures,
            })
          }}
        />
      </Flex>
      <Spacer y={4} />
      <Box px={2}>
        <ArtworkTombstone artwork={artwork} refetchArtwork={refetchArtwork} />
      </Box>
    </Box>
  )
}

export const ArtworkHeaderFragmentContainer = createFragmentContainer(ArtworkHeader, {
  artwork: graphql`
    fragment ArtworkHeader_artwork on Artwork {
      ...ArtworkScreenNavHeader_artwork
      ...ArtworkActions_artwork
      ...ArtworkTombstone_artwork

      figures {
        ...ImageCarousel_figures
      }

      images: figures {
        __typename
        ... on Image {
          imageURL
        }
      }

      isSetVideoAsCover
      title
      href
      internalID
      slug
      visibilityLevel
      artists(shallow: true) {
        name
      }
      partner(shallow: true) {
        name
      }
    }
  `,
})
