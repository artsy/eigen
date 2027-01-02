import { ContextModule, OwnerType } from "@artsy/cohesion"
import { MagicMagnifyingGlassIcon, ShareIcon, ShowIcon } from "@artsy/icons/native"
import { Flex, Text, useSpace, Touchable } from "@artsy/palette-mobile"
import { ArtworkActions_artwork$data } from "__generated__/ArtworkActions_artwork.graphql"
import {
  findSimilarArtworksPath,
  tappedFindSimilarArtworks,
} from "app/Components/ArtsyLens/findSimilarArtworks"
import { LegacyNativeModules } from "app/NativeModules/LegacyNativeModules"
import { ArtworkSaveButton } from "app/Scenes/Artwork/Components/ArtworkSaveButton"
import { isOpenOrUpcomingSale } from "app/Scenes/Artwork/utils/isOpenOrUpcomingSale"
import { RouterLink } from "app/system/navigation/RouterLink"
import { cm2in } from "app/utils/conversions"
import { useEchoMessage } from "app/utils/hooks/useEchoMessage"
import { useEnableArtsyLens } from "app/utils/hooks/useEnableArtsyLens"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { Schema } from "app/utils/track"
import { createFragmentContainer, graphql } from "react-relay"
import { useTracking } from "react-tracking"
import styled from "styled-components/native"

interface ArtworkActionsProps {
  artwork: ArtworkActions_artwork$data
  shareOnPress: () => void
}

export const ArtworkActions: React.FC<ArtworkActionsProps> = ({ artwork, shareOnPress }) => {
  const { image, id, slug, heightCm, widthCm, diameterCm, isHangable, sale } = artwork
  const { trackEvent } = useTracking()
  const space = useSpace()
  const virVideoURL = useEchoMessage("ARVIRVideo") ?? ""
  const enableFindSimilarArtworks = useEnableArtsyLens()
  const enableImprovedVIR = useFeatureFlag("AREnableImprovedVIRViewInRoom")

  const openOrUpcomingSale = isOpenOrUpcomingSale(sale)

  const openViewInRoom = () => {
    // With the flag on, prefer the largest available version for a crisp texture (falling back to
    // the default url); with it off, keep the shipping behavior so the experience is comparable and
    // revertible, and non-LiDAR devices don't download a heavy uncached image for no benefit.
    const imageURL = enableImprovedVIR ? image?.largeImageURL ?? image?.url : image?.url
    if (imageURL == null || !((widthCm && heightCm) || diameterCm)) {
      return
    }

    const artworkWidth = (widthCm || diameterCm) as number
    const artworkHeight = (heightCm || diameterCm) as number
    const heightIn = cm2in(artworkHeight)
    const widthIn = cm2in(artworkWidth)

    trackEvent({
      action_name: Schema.ActionNames.ViewInRoom,
      action_type: Schema.ActionTypes.Tap,
      context_module: Schema.ContextModules.ArtworkActions,
    })

    LegacyNativeModules.ARTNativeScreenPresenterModule.presentAugmentedRealityVIR(
      imageURL,
      widthIn,
      heightIn,
      slug,
      id,
      virVideoURL,
      enableImprovedVIR
    )
  }

  return (
    // Wraps onto a second line when the actions don't fit (e.g. 375pt screens with View in Room)
    <Flex
      justifyContent="center"
      flexDirection="row"
      flexWrap="wrap"
      width="100%"
      style={{ columnGap: space(2), rowGap: space(2) }}
    >
      <ArtworkSaveButton artwork={artwork} saveToDefaultCollectionOnly={openOrUpcomingSale} />
      {!!(LegacyNativeModules.ARCocoaConstantsModule.AREnabled && isHangable) && (
        <Touchable
          accessibilityRole="button"
          hitSlop={{
            top: space(1),
            bottom: space(1),
          }}
          haptic
          onPress={() => openViewInRoom()}
        >
          <UtilButton>
            <ShowIcon mr={0.5} />
            <Text variant="sm">View in Room</Text>
          </UtilButton>
        </Touchable>
      )}
      <Touchable
        accessibilityRole="button"
        hitSlop={{
          top: space(1),
          bottom: space(1),
          right: space(1),
        }}
        haptic
        onPress={() => shareOnPress()}
      >
        <UtilButton>
          <ShareIcon mr={0.5} />
          <Text variant="sm">Share</Text>
        </UtilButton>
      </Touchable>
      {!!enableFindSimilarArtworks && (
        <RouterLink
          to={findSimilarArtworksPath(slug)}
          disablePrefetch
          accessibilityRole="button"
          accessibilityLabel="Find similar artworks"
          hitSlop={{
            top: space(1),
            bottom: space(1),
            right: space(1),
          }}
          haptic
          onPress={() => {
            trackEvent(
              tappedFindSimilarArtworks({
                contextModule: ContextModule.artworkActions,
                contextScreenOwnerType: OwnerType.artwork,
              })
            )
          }}
          testID="artwork-find-similar-button"
        >
          <UtilButton>
            <MagicMagnifyingGlassIcon mr={0.5} />
            <Text variant="sm">Find similar</Text>
          </UtilButton>
        </RouterLink>
      )}
    </Flex>
  )
}

const UtilButton = styled(Flex)`
  flex-direction: row;
  justify-content: flex-start;
  align-items: center;
`

export const ArtworkActionsFragmentContainer = createFragmentContainer(ArtworkActions, {
  artwork: graphql`
    fragment ArtworkActions_artwork on Artwork {
      ...ArtworkSaveButton_artwork
      id
      slug
      isHangable
      image {
        url
        largeImageURL: url(version: ["normalized", "larger", "large"])
      }
      widthCm
      heightCm
      diameterCm
      sale {
        isAuction
        isClosed
      }
    }
  `,
})
