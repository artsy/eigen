import { ActionType, ContextModule, OwnerType, TappedMainArtworkGrid } from "@artsy/cohesion"
import {
  Box,
  Flex,
  Image,
  Skeleton,
  SkeletonBox,
  SkeletonText,
  Spacer,
  Text,
  TextProps,
  Touchable,
  useColor,
  useScreenDimensions,
} from "@artsy/palette-mobile"
import { ArtworkGridItem_artwork$data } from "__generated__/ArtworkGridItem_artwork.graphql"
import { CreateArtworkAlertModal } from "app/Components/Artist/ArtistArtworks/CreateArtworkAlertModal"
import { filterArtworksParams } from "app/Components/ArtworkFilter/ArtworkFilterHelpers"
import { ArtworksFiltersStore } from "app/Components/ArtworkFilter/ArtworkFilterStore"
import { ArtworkAuctionTimer } from "app/Components/ArtworkGrids/ArtworkAuctionTimer"
import { ArtworkSaveIconWrapper } from "app/Components/ArtworkGrids/ArtworkSaveIconWrapper"
import { ArtworkSocialSignal } from "app/Components/ArtworkGrids/ArtworkSocialSignal"
import { useSaveArtworkToArtworkLists } from "app/Components/ArtworkLists/useSaveArtworkToArtworkLists"
import { ArtworkSaleMessage } from "app/Components/ArtworkRail/ArtworkSaleMessage"
import { ContextMenuArtwork, trackLongPress } from "app/Components/ContextMenu/ContextMenuArtwork"
import { DurationProvider } from "app/Components/Countdown"
import { Disappearable } from "app/Components/Disappearable"
import { SelectionCheck } from "app/Components/SelectionCheck/SelectionCheck"
import { ICON_HIT_SLOP } from "app/Components/constants"
import { PartnerOffer } from "app/Scenes/Activity/components/PartnerOfferCreatedNotification"
import { GlobalStore } from "app/store/GlobalStore"
import { RouterLink } from "app/system/navigation/RouterLink"
import { useArtworkBidding } from "app/utils/Websockets/auctions/useArtworkBidding"
import { getArtworkSignalTrackingFields } from "app/utils/getArtworkSignalTrackingFields"
import { saleMessageOrBidInfo } from "app/utils/getSaleMessgeOrBidInfo"
import { getTimer } from "app/utils/getTimer"
import { useDevToggle } from "app/utils/hooks/useDevToggle"
import { useMaxHeaderImageHeight } from "app/utils/hooks/useMaxHeaderImageHeight"
import { useSaveArtwork } from "app/utils/mutations/useSaveArtwork"
import { RandomNumberGenerator } from "app/utils/placeholders"
import {
  ArtworkActionTrackingProps,
  tracks as artworkActionTracks,
} from "app/utils/track/ArtworkActions"
import React, { memo, useRef, useState } from "react"
import { Platform, Text as RNText, View, ViewProps } from "react-native"
import { isTablet } from "react-native-device-info"
import { createFragmentContainer, graphql } from "react-relay"
import { useTracking } from "react-tracking"
import { LotProgressBar } from "./LotProgressBar"

const MAX_IMAGE_HEIGHT = 280
// The text below an artwork, and most of the large title that is above the first one when a list opens
const ARTWORK_TEXT_HEIGHT = 160

export type PriceOfferMessage = { priceListedMessage: string; priceWithDiscountMessage: string }
export interface ArtworkProps extends ArtworkActionTrackingProps {
  /** styles for each field: allows for customization of each field */
  artistNamesTextStyle?: TextProps
  artwork: ArtworkGridItem_artwork$data
  artworkMetaStyle?: ViewProps["style"]
  disableArtworksListPrompt?: boolean
  disableProgressiveOnboarding?: boolean
  /** Hide sale info */
  height?: number
  hideCuratorsPickSignal?: boolean
  hideIncreasedInterestSignal?: boolean
  /** Hide partner name */
  hidePartner?: boolean
  hideRegisterBySignal?: boolean
  hideSaleInfo?: boolean
  hideSaveIcon?: boolean
  /** Pass Tap to override generic ing, used for home tracking in rails */
  itemIndex?: number
  lotLabelTextStyle?: TextProps
  /** Overrides onPress and prevents the default behaviour. */
  onPress?: (artworkID: string, artwork?: ArtworkGridItem_artwork$data, itemIndex?: number) => void
  partnerNameTextStyle?: TextProps
  partnerOffer?: PartnerOffer | null
  priceOfferMessage?: PriceOfferMessage
  saleInfoTextStyle?: TextProps
  /** Show the lot number (Lot 213) */
  showLotLabel?: boolean
  titleTextStyle?: TextProps
  trackTap?: (artworkSlug: string, index?: number) => void
  /** allows for artwork to be added to recent searches */
  updateRecentSearchesOnTap?: boolean
  hideCreateAlertOnArtworkPreview?: boolean
  /** fit the artwork to the frame with limited height */
  fitToFrame?: boolean
  /** fit the artwork to the room of the page, in sight together with its text. For lists with one per row */
  fitToPage?: boolean
  /** Shows a check on the image and turns off navigation and the long-press menu. Pass it only in grids that select artworks. */
  isSelected?: boolean
}

export const Artwork: React.FC<ArtworkProps> = memo(
  ({
    artistNamesTextStyle,
    artwork,
    artworkMetaStyle,
    contextModule,
    contextScreen,
    contextScreenOwnerId,
    contextScreenOwnerSlug,
    contextScreenOwnerType,
    contextScreenQuery,
    disableArtworksListPrompt = false,
    height,
    // disableProgressiveOnboarding = false,
    hideCuratorsPickSignal = false,
    hideIncreasedInterestSignal = false,
    hidePartner = false,
    hideRegisterBySignal = false,
    hideSaleInfo = false,
    hideSaveIcon = false,
    itemIndex,
    lotLabelTextStyle,
    onPress,
    partnerNameTextStyle,
    partnerOffer,
    priceOfferMessage,
    saleInfoTextStyle,
    showLotLabel = false,
    titleTextStyle,
    trackTap,
    updateRecentSearchesOnTap = false,
    hideCreateAlertOnArtworkPreview = false,
    fitToFrame = false,
    fitToPage = false,
    isSelected,
  }) => {
    const itemRef = useRef<any>(null)
    const disappearableRef = useRef<Disappearable>(null)
    const showArtworkInternalID = useDevToggle("DTShowArtworkInternalIDOnRails")
    const isIPad = isTablet()
    const { height: screenHeight } = useScreenDimensions()
    const maxPageImageHeight = useMaxHeaderImageHeight(ARTWORK_TEXT_HEIGHT)

    const color = useColor()
    const tracking = useTracking()
    const [showCreateArtworkAlertModal, setShowCreateArtworkAlertModal] = useState(false)
    const isIOS = Platform.OS === "ios"

    let filterParams: any = undefined

    // This is needed to make sure the filter context is defined
    if (ArtworksFiltersStore.useStore()) {
      // eslint-disable-next-line react-hooks/rules-of-hooks
      const appliedFilters = ArtworksFiltersStore.useStoreState((state) => state.appliedFilters)
      filterParams = filterArtworksParams(appliedFilters)
    }

    const extendedBiddingEndAt = artwork.saleArtwork?.extendedBiddingEndAt
    const lotEndAt = artwork.saleArtwork?.endAt
    const biddingEndAt = extendedBiddingEndAt ?? lotEndAt
    const lotID = artwork.saleArtwork?.lotID
    const collectorSignals = artwork.collectorSignals
    const isAuction = artwork.sale?.isAuction

    const { currentBiddingEndAt, lotSaleExtended } = useArtworkBidding({
      lotID,
      lotEndAt,
      biddingEndAt,
    })

    const addArtworkToRecentSearches = () => {
      if (updateRecentSearchesOnTap) {
        GlobalStore.actions.search.addRecentSearch({
          type: "AUTOSUGGEST_RESULT_TAPPED",
          props: {
            imageUrl: artwork?.image?.url ?? null,
            href: artwork.href,
            slug: artwork.slug,
            displayLabel: `${artwork.artistNames}, ${artwork.title} (${artwork.date})`,
            __typename: "Artwork",
            displayType: "Artwork",
          },
        })
      }
    }

    const onArtworkSavedOrUnSaved = (saved: boolean) => {
      const { availability, isAcquireable, isBiddable, isInquireable, isOfferable } = artwork
      const params = {
        acquireable: isAcquireable,
        availability,
        biddable: isBiddable,
        context_module: contextModule,
        context_screen: contextScreen,
        context_screen_owner_id: contextScreenOwnerId,
        context_screen_owner_slug: contextScreenOwnerSlug,
        context_screen_owner_type: contextScreenOwnerType,
        item_id: artwork.internalID,
        item_slug: artwork.slug,
        inquireable: isInquireable,
        offerable: isOfferable,
      }
      tracking.trackEvent(artworkActionTracks.saveOrUnsaveArtwork(saved, params))
    }

    const { isSaved, saveArtworkToLists } = useSaveArtworkToArtworkLists({
      artworkFragmentRef: artwork,
      onCompleted: onArtworkSavedOrUnSaved,
    })

    const handleArtworkSave = useSaveArtwork({
      id: artwork.id,
      internalID: artwork.internalID,
      isSaved: !!artwork.isSaved,
      onCompleted: onArtworkSavedOrUnSaved,
    })

    const { hasEnded } = getTimer(partnerOffer?.endAt || "")

    const handleTap = () => {
      if (onPress) {
        return onPress(artwork.slug, artwork, itemIndex)
      }

      addArtworkToRecentSearches()
      trackArtworkTap()
    }

    const navigationProps = partnerOffer && !!hasEnded ? { artworkOfferExpired: true } : undefined
    const isSelectable = isSelected !== undefined

    const trackArtworkTap = () => {
      // Unless you explicitly pass in a tracking function or provide a contextScreenOwnerType, we won't track
      // taps from the grid.
      if (trackTap) {
        trackTap(artwork.slug, itemIndex)
      } else if (contextScreenOwnerType) {
        const genericTapEvent: TappedMainArtworkGrid = {
          action: ActionType.tappedMainArtworkGrid,
          context_module: contextModule || ContextModule.artworkGrid,
          context_screen: contextScreen,
          context_screen_owner_type: contextScreenOwnerType,
          context_screen_owner_id: contextScreenOwnerId,
          context_screen_owner_slug: contextScreenOwnerSlug,
          destination_screen_owner_type: OwnerType.artwork,
          destination_screen_owner_id: artwork.internalID,
          destination_screen_owner_slug: artwork.slug,
          position: itemIndex,
          query: contextScreenQuery,
          sort: filterParams?.sort,
          type: "thumbnail",
          ...getArtworkSignalTrackingFields(artwork.collectorSignals),
        }

        tracking.trackEvent(genericTapEvent)
      }
    }

    const saleInfo = saleMessageOrBidInfo({
      artwork,
      collectorSignals: collectorSignals,
      auctionSignals: collectorSignals?.auction,
    })

    const endsAt = artwork.sale?.cascadingEndTimeIntervalMinutes
      ? currentBiddingEndAt
      : artwork.saleArtwork?.endAt || artwork.sale?.endAt

    const canShowAuctionProgressBar =
      !!artwork.sale?.extendedBiddingPeriodMinutes && !!artwork.sale?.extendedBiddingIntervalMinutes

    const displayPriceOfferMessage =
      !!priceOfferMessage &&
      !!priceOfferMessage.priceListedMessage &&
      !!priceOfferMessage.priceWithDiscountMessage

    const displayLimitedTimeOfferSignal =
      collectorSignals?.partnerOffer?.isAvailable && !isAuction && !displayPriceOfferMessage

    const handleSupress = () => {
      disappearableRef.current?.disappear()
    }

    const displayArtworkSocialSignal =
      !isAuction && !displayLimitedTimeOfferSignal && !!collectorSignals

    const maxFramedImageHeight = isIPad ? screenHeight / 2.5 : MAX_IMAGE_HEIGHT
    const maxImageHeight = fitToPage ? maxPageImageHeight : maxFramedImageHeight
    const framedImageHeight = height === undefined ? height : Math.min(height, maxImageHeight)

    return (
      <Disappearable ref={disappearableRef}>
        <ContextMenuArtwork
          onSupressArtwork={handleSupress}
          contextModule={contextModule ?? ContextModule.artworkGrid}
          contextScreenOwnerType={contextScreenOwnerType}
          onCreateAlertActionPress={() => setShowCreateArtworkAlertModal(true)}
          artwork={artwork}
          hideCreateAlertOnArtworkPreview={hideCreateAlertOnArtworkPreview}
          width={Number(height ?? 0) * (artwork.image?.aspectRatio ?? 1)}
          height={height}
          disabled={isSelectable}
        >
          <RouterLink
            haptic
            underlayColor={color("mono0")}
            onPress={handleTap}
            // To prevent navigation when opening the long-press context menu, `onLongPress` & `delayLongPress` need to be set (https://github.com/mpiannucci/react-native-context-menu-view/issues/60)
            onLongPress={
              isSelectable
                ? undefined
                : () => {
                    // Android long press is tracked inside of the ContextMenuArtwork component
                    if (contextScreenOwnerType && isIOS) {
                      tracking.trackEvent(
                        trackLongPress.longPressedArtwork(
                          ContextModule.artworkGrid,
                          contextScreenOwnerType,
                          artwork.slug
                        )
                      )
                    }
                  }
            }
            delayLongPress={400}
            navigationProps={navigationProps}
            to={artwork.href}
            testID={`artworkGridItem-${artwork.title}`}
            disableNavigation={isSelectable}
            disablePrefetch={isSelectable}
            accessibilityRole={isSelectable ? "checkbox" : undefined}
            accessibilityState={isSelectable ? { checked: isSelected } : undefined}
          >
            <View ref={itemRef}>
              {!!isSelected && (
                <Box position="absolute" top={1} right={1} zIndex={1}>
                  <SelectionCheck checked />
                </Box>
              )}
              {!!artwork.image?.url &&
                (fitToFrame || fitToPage ? (
                  <View
                    style={{
                      backgroundColor: color("mono5"),
                      width: "100%",
                      // With one artwork per row the picture is wider than the text below it
                      minWidth: Number(height ?? 0) * (artwork.image.aspectRatio ?? 1),
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Image
                      src={artwork.image.url}
                      aspectRatio={artwork.image.aspectRatio ?? 1}
                      height={framedImageHeight}
                      width={Number(framedImageHeight) * (artwork.image.aspectRatio ?? 1)}
                      blurhash={artwork.image.blurhash}
                      resizeMode="contain"
                    />
                  </View>
                ) : (
                  <View>
                    <Image
                      src={artwork.image.url}
                      aspectRatio={artwork.image.aspectRatio ?? 1}
                      height={height}
                      width={Number(height) * (artwork.image.aspectRatio ?? 1)}
                      blurhash={artwork.image.blurhash}
                      resizeMode="contain"
                    />
                  </View>
                ))}
              {!!canShowAuctionProgressBar && (
                <Box mt={1}>
                  <DurationProvider startAt={endsAt ?? undefined}>
                    <LotProgressBar
                      duration={null}
                      startAt={artwork.sale?.startAt}
                      extendedBiddingPeriodMinutes={artwork.sale.extendedBiddingPeriodMinutes}
                      extendedBiddingIntervalMinutes={artwork.sale.extendedBiddingIntervalMinutes}
                      biddingEndAt={endsAt}
                      hasBeenExtended={lotSaleExtended}
                    />
                  </DurationProvider>
                </Box>
              )}

              <Flex
                flexDirection="row"
                justifyContent="space-between"
                mt={1}
                style={artworkMetaStyle}
              >
                <Flex flex={1}>
                  {/* This is useful for debugging purposes */}
                  {!!showArtworkInternalID && (
                    // We are double wrapping the text in a RNText to fix the ellipsizeMode issue on android
                    <RNText numberOfLines={1} ellipsizeMode="middle">
                      <Text color="blue100" variant="xs" fontWeight="bold">
                        {artwork.internalID}
                      </Text>
                    </RNText>
                  )}

                  {!!showLotLabel && !!artwork.saleArtwork?.lotLabel && (
                    <Text variant="xs" numberOfLines={1} caps {...lotLabelTextStyle}>
                      Lot {artwork.saleArtwork.lotLabel}
                    </Text>
                  )}
                  {!!artwork.artistNames && (
                    <RNText numberOfLines={1}>
                      <Text
                        lineHeight="18px"
                        weight="regular"
                        variant="xs"
                        {...artistNamesTextStyle}
                      >
                        {artwork.artistNames}
                      </Text>
                    </RNText>
                  )}
                  {!!artwork.title && (
                    <RNText numberOfLines={1}>
                      <Text
                        lineHeight="18px"
                        variant="xs"
                        weight="regular"
                        color="mono60"
                        {...titleTextStyle}
                      >
                        <Text lineHeight="18px" variant="xs" weight="regular">
                          {artwork.title}
                        </Text>
                        {artwork.date ? `, ${artwork.date}` : ""}
                      </Text>
                    </RNText>
                  )}
                  {!hidePartner && !!artwork.partner?.name && (
                    <RNText numberOfLines={1}>
                      <Text
                        variant="xs"
                        lineHeight="18px"
                        color="mono60"
                        numberOfLines={1}
                        {...partnerNameTextStyle}
                      >
                        {artwork.partner.name}
                      </Text>
                    </RNText>
                  )}
                  {!!displayPriceOfferMessage && (
                    <Flex flexDirection="row">
                      <Text lineHeight="20px" variant="xs" numberOfLines={1} fontWeight="bold">
                        {priceOfferMessage.priceWithDiscountMessage}
                      </Text>
                      <Text color="mono60" variant="xs">
                        {" "}
                        (List price: {priceOfferMessage.priceListedMessage})
                      </Text>
                    </Flex>
                  )}
                  {!!saleInfo && !hideSaleInfo && !displayPriceOfferMessage && (
                    <ArtworkSaleMessage
                      artwork={artwork}
                      saleMessage={saleInfo}
                      displayLimitedTimeOfferSignal={displayLimitedTimeOfferSignal}
                      saleInfoTextStyle={saleInfoTextStyle}
                    />
                  )}

                  {!!artwork.isUnlisted && (
                    <Text lineHeight="18px" variant="xs" numberOfLines={1} fontWeight="bold">
                      Exclusive Access
                    </Text>
                  )}

                  {!!isAuction && !!collectorSignals && (
                    <ArtworkAuctionTimer
                      collectorSignals={collectorSignals}
                      hideRegisterBySignal={hideRegisterBySignal}
                    />
                  )}

                  {!!displayArtworkSocialSignal && (
                    <ArtworkSocialSignal
                      collectorSignals={collectorSignals}
                      hideCuratorsPick={hideCuratorsPickSignal}
                      hideIncreasedInterest={hideIncreasedInterestSignal}
                    />
                  )}
                </Flex>

                {!hideSaveIcon && (
                  <Flex flexDirection="row" alignItems="flex-start">
                    {!!isAuction && !!collectorSignals?.auction?.lotWatcherCount && (
                      <Text lineHeight="18px" variant="xs" numberOfLines={1}>
                        {collectorSignals.auction.lotWatcherCount}
                      </Text>
                    )}
                    <Touchable
                      accessibilityRole="button"
                      accessibilityLabel={
                        isSaved ? "Remove from saved artworks" : "Save artwork to lists"
                      }
                      haptic
                      onPress={disableArtworksListPrompt ? handleArtworkSave : saveArtworkToLists}
                      testID="save-artwork-icon"
                      hitSlop={ICON_HIT_SLOP}
                    >
                      <ArtworkSaveIconWrapper isSaved={!!isSaved} />
                    </Touchable>
                  </Flex>
                )}
              </Flex>
            </View>
          </RouterLink>
        </ContextMenuArtwork>

        {!!showCreateArtworkAlertModal && (
          <CreateArtworkAlertModal
            artwork={artwork}
            onClose={() => setShowCreateArtworkAlertModal(false)}
            visible={showCreateArtworkAlertModal}
          />
        )}
      </Disappearable>
    )
  }
)

export default createFragmentContainer(Artwork, {
  artwork: graphql`
    fragment ArtworkGridItem_artwork on Artwork
    @argumentDefinitions(
      includeAllImages: { type: "Boolean", defaultValue: false }
      width: { type: "Int" }
    ) {
      ...CreateArtworkAlertModal_artwork
      ...ContextMenuArtwork_artwork @arguments(width: $width)
      availability
      title
      date
      saleMessage
      slug
      artists(shallow: true) {
        name
      }
      widthCm
      heightCm
      isHangable
      id
      internalID
      isAcquireable
      isBiddable
      isInquireable
      isOfferable
      isSaved
      isUnlisted
      artistNames
      href
      sale {
        isAuction
        isClosed
        displayTimelyAt
        cascadingEndTimeIntervalMinutes
        extendedBiddingPeriodMinutes
        extendedBiddingIntervalMinutes
        endAt
        startAt
      }
      saleArtwork {
        counts {
          bidderPositions
        }
        formattedEndDateTime
        currentBid {
          display
        }
        lotID
        lotLabel
        endAt
        extendedBiddingEndAt
      }
      partner(shallow: true) {
        name
      }
      image(includeAll: $includeAllImages) {
        blurhash
        url(version: ["larger", "large", "medium", "small", "square"])
        aspectRatio
        width # required for guessing the image placeholder dimensions
        height # required for guessing the image placeholder dimensions
        resized(width: $width) {
          src
          srcSet
          width
          height
        }
      }
      collectorSignals {
        partnerOffer {
          isAvailable
          endAt
          priceWithDiscount {
            display
          }
        }
        auction {
          lotWatcherCount
          bidCount
          liveBiddingStarted
          lotClosesAt
        }
        primaryLabel
        ...ArtworkAuctionTimer_collectorSignals
        ...ArtworkSocialSignal_collectorSignals
      }
      ...ArtworkSaleMessage_artwork
      ...useSaveArtworkToArtworkLists_artwork
    }
  `,
})

export const ArtworkGridItemPlaceholder: React.FC<{ seed?: number }> = ({
  seed = Math.random(),
}) => {
  const rng = new RandomNumberGenerator(seed)

  return (
    <Skeleton>
      <SkeletonBox height={rng.next({ from: 50, to: 150 })} width="100%" />
      <Spacer y={1} />
      <SkeletonText variant="xs">Artwork Title</SkeletonText>
      <SkeletonText variant="xs" mt={0.5}>
        Artwork Description
      </SkeletonText>
    </Skeleton>
  )
}
