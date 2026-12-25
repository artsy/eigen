import { ContextModule, ScreenOwnerType } from "@artsy/cohesion"
import { Flex, useScreenDimensions, useSpace } from "@artsy/palette-mobile"
import { ArtworkGridItem_artwork$data } from "__generated__/ArtworkGridItem_artwork.graphql"
import ArtworkGridItem, {
  ArtworkProps,
  PriceOfferMessage,
} from "app/Components/ArtworkGrids/ArtworkGridItem"
import { PartnerOffer } from "app/Scenes/Activity/components/PartnerOfferCreatedNotification"
import { Sentinel } from "app/utils/Sentinel"
import { useMaxHeaderImageHeight } from "app/utils/hooks/useMaxHeaderImageHeight"
import { NUM_COLUMNS_MASONRY } from "app/utils/masonryHelpers"
import { ViewProps } from "react-native"
import { FragmentRefs } from "relay-runtime"

// The text below an artwork, and most of the large title that is above the first one when a list opens
const ARTWORK_TEXT_HEIGHT = 160

interface Artwork {
  readonly id: string
  readonly internalID?: string | null
  readonly image:
    | {
        readonly aspectRatio: number
      }
    | null
    | undefined
  readonly slug: string
  readonly " $fragmentSpreads": FragmentRefs<"ArtworkGridItem_artwork">
}

interface MasonryArtworkGridItemProps extends Omit<ArtworkProps, "artwork"> {
  fullWidth?: boolean
  artworkMetaStyle?: ViewProps["style"]
  contextModule?: ContextModule
  contextScreen?: ScreenOwnerType
  contextScreenOwnerId?: string
  contextScreenOwnerSlug?: string
  contextScreenOwnerType?: ScreenOwnerType
  index: number
  item: Artwork
  numColumns?: number
  onPress?: (artworkID: string, artwork?: ArtworkGridItem_artwork$data, itemIndex?: number) => void
  partnerOffer?: PartnerOffer | null
  priceOfferMessage?: PriceOfferMessage
  hideSaveIcon?: boolean
  hideSaleInfo?: boolean
  fitToFrame?: boolean
  /**
   * Called when this artwork enters/leaves the viewport.
   * Use for impression tracking in nested, non-scroll grids.
   */
  onItemVisibilityChange?: (artworkInternalID: string, index: number, visible: boolean) => void
  /** The room the grid has, when that is less than the whole screen */
  width?: number
}

export const MasonryArtworkGridItem: React.FC<MasonryArtworkGridItemProps> = ({
  fullWidth = false,
  artworkMetaStyle = {},
  contextModule,
  contextScreen,
  contextScreenOwnerId,
  contextScreenOwnerSlug,
  contextScreenOwnerType,
  index,
  item,
  numColumns = NUM_COLUMNS_MASONRY,
  onPress,
  partnerOffer,
  priceOfferMessage,
  onItemVisibilityChange,
  width: gridWidth,
  ...rest
}) => {
  const space = useSpace()
  const { width: screenWidth } = useScreenDimensions()
  const width = gridWidth ?? screenWidth
  const maxImageHeight = useMaxHeaderImageHeight(ARTWORK_TEXT_HEIGHT)

  const imgAspectRatio = item.image?.aspectRatio ?? 1
  // No paddings are needed for single column grids
  const imgWidth = numColumns === 1 ? width : width / numColumns - space(2) - space(1)
  const imgHeight = imgWidth / imgAspectRatio

  return (
    <>
      <Flex
        left={
          fullWidth
            ? // When displayed full width, we want artworks to be displayed full width
              // Therefore, we need to remove the padding that comes from artwork grid item
              -space(1)
            : 0
        }
      >
        <ArtworkGridItem
          {...rest}
          // An artwork that has the full width can get taller than the page. Keep it whole and in
          // sight together with its text
          {...(numColumns === 1 && { fitToFrame: true, maxFrameHeight: maxImageHeight })}
          artwork={item}
          artworkMetaStyle={artworkMetaStyle}
          contextModule={contextModule}
          contextScreen={contextScreen}
          contextScreenOwnerId={contextScreenOwnerId}
          contextScreenOwnerSlug={contextScreenOwnerSlug}
          contextScreenOwnerType={contextScreenOwnerType}
          height={imgHeight}
          itemIndex={index}
          onPress={onPress}
          partnerOffer={partnerOffer}
          priceOfferMessage={priceOfferMessage}
        />
      </Flex>
      {!!onItemVisibilityChange && (
        <Sentinel
          threshold={0.5}
          onChange={(visible) => onItemVisibilityChange(item.internalID || item.id, index, visible)}
        />
      )}
    </>
  )
}
