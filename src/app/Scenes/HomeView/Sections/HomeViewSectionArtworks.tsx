import { ContextModule, OwnerType, ScreenOwnerType } from "@artsy/cohesion"
import {
  Flex,
  FlexProps,
  Join,
  Skeleton,
  SkeletonBox,
  SkeletonText,
  Spacer,
  useScreenDimensions,
} from "@artsy/palette-mobile"
import { ArtworkGridItem_artwork$data } from "__generated__/ArtworkGridItem_artwork.graphql"
import { ArtworkRail_artworks$data } from "__generated__/ArtworkRail_artworks.graphql"
import { HomeViewSectionArtworksQuery } from "__generated__/HomeViewSectionArtworksQuery.graphql"
import { HomeViewSectionArtworks_section$key } from "__generated__/HomeViewSectionArtworks_section.graphql"
import { GenericGridPlaceholder } from "app/Components/ArtworkGrids/GenericGrid"
import { ArtworkRail } from "app/Components/ArtworkRail/ArtworkRail"
import {
  ARTWORK_RAIL_CARD_IMAGE_HEIGHT,
  ARTWORK_RAIL_CARD_MIN_WIDTH,
} from "app/Components/ArtworkRail/ArtworkRailCardImage"
import { SectionTitle } from "app/Components/SectionTitle"
import { HomeViewSectionSentinel } from "app/Scenes/HomeView/Components/HomeViewSectionSentinel"
import { HomeViewStore } from "app/Scenes/HomeView/HomeViewContext"
import { HomeViewSectionArtworksGrid } from "app/Scenes/HomeView/Sections/HomeViewSectionArtworksGrid"
import { getHomeViewSectionHref } from "app/Scenes/HomeView/helpers/getHomeViewSectionHref"
import { useHomeViewTracking } from "app/Scenes/HomeView/hooks/useHomeViewTracking"
import { useItemsImpressionsTracking } from "app/Scenes/HomeView/hooks/useImpressionsTracking"
import { useLiveHomeViewSectionIDs } from "app/Scenes/HomeView/hooks/useLiveHomeViewSectionIDs"
import { getRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { extractNodes } from "app/utils/extractNodes"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { NoFallback, withSuspense } from "app/utils/hooks/withSuspense"
import { isDislikeArtworksEnabledFor } from "app/utils/isDislikeArtworksEnabledFor"
import { useNumColumnsMasonry } from "app/utils/masonryHelpers"
import { useMemoizedRandom } from "app/utils/placeholders"
import { times } from "lodash"
import { memo, useEffect, useState } from "react"
import { fetchQuery, graphql, useFragment, useLazyLoadQuery } from "react-relay"
import type { SectionSharedProps } from "app/Scenes/HomeView/Sections/Section"

interface HomeViewSectionArtworksProps extends FlexProps {
  section: HomeViewSectionArtworks_section$key
  index: number
}

const GRID_MAX_ARTWORKS_COUNT = 4
// Matches the height of the palette Button rendered below the grid.
const VIEW_MORE_BUTTON_HEIGHT = 50

export const HomeViewSectionArtworks: React.FC<HomeViewSectionArtworksProps> = ({
  section: sectionProp,
  index,
  ...flexProps
}) => {
  const tracking = useHomeViewTracking()

  const section = useFragment(fragment, sectionProp)
  const viewableSections = HomeViewStore.useStoreState((state) => state.viewableSections)

  const liveSectionIDs = useLiveHomeViewSectionIDs()
  const enableHidingDislikedArtworks = useFeatureFlag("AREnableHidingDislikedArtworks")
  const liveRefetchKey = HomeViewStore.useStoreState((state) => state.liveRefetchKey)

  const isLiveRefreshRail = liveSectionIDs.includes(section.internalID)

  const shouldShowInGrid = section.component?.type === "ArtworksGrid"
  const contextModule = section.contextModule as ContextModule

  const isRailInViewport = viewableSections.includes(section.internalID)

  // Set when a live refresh completes; cleared once we've re-fired railViewed for it. Lets us fire
  // when the rail is on screen — now, or later when it's scrolled into view.
  const [hasPendingRailViewed, setHasPendingRailViewed] = useState(false)

  const { onViewableItemsChanged, viewabilityConfig, resetTracking, trackingKey } =
    useItemsImpressionsTracking({
      // It is important here to tell if the rail is visible or not, because the viewability config
      // default behavior, doesn't take into account the fact that the rail could be not visible
      // on the screen because it's within a scrollable container.
      isInViewport: isRailInViewport && section.trackItemImpressions,
      contextModule,
    })

  // On a refetch bump, flag that railViewed should re-fire for this refresh (the effect below
  // fires it once the rail is on screen — now or when scrolled to), and force-fetch this rail. This
  // effect runs per-section, so every live rail (recommended, new works for you, and any future
  // ones in liveSectionIDs) refetches — in view or not — so no live rail goes stale. On complete we
  // reset the per-item impression guard so items re-track against the fresh data.
  useEffect(() => {
    if (isLiveRefreshRail && liveRefetchKey > 0) {
      setHasPendingRailViewed(true)

      const subscription = fetchQuery<HomeViewSectionArtworksQuery>(
        getRelayEnvironment(),
        homeViewSectionArtworksQuery,
        { id: section.internalID, enableHidingDislikedArtworks },
        { networkCacheConfig: { force: true } }
      ).subscribe({
        complete: () => {
          resetTracking()
        },
        error: (error: Error) => {
          console.error("Failed to refresh live artworks rail", error)
        },
      })

      return () => subscription.unsubscribe()
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveRefetchKey])

  // Re-fire railViewed after a live refresh, once the rail is on screen. Driven by the reactive
  // `isRailInViewport` (from viewableSections, which updates on scroll), so a rail that was off
  // screen at refresh time still re-fires when it's later scrolled into view.
  useEffect(() => {
    if (hasPendingRailViewed && isRailInViewport) {
      tracking.viewedSection(contextModule, index)
      setHasPendingRailViewed(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPendingRailViewed, isRailInViewport])

  let artworks = extractNodes(section.artworksConnection)

  if (isDislikeArtworksEnabledFor(contextModule)) {
    artworks = artworks.filter((artwork) => !artwork.isDisliked)
  }

  const viewAll = section.component?.behaviors?.viewAll

  if (!artworks.length) {
    return null
  }

  const artworksForGrid = shouldShowInGrid ? artworks.slice(0, GRID_MAX_ARTWORKS_COUNT) : artworks

  const handleOnArtworkPress = (artwork: ArtworkRail_artworks$data[number], position: number) => {
    tracking.tappedArtworkGroup(
      artwork.internalID,
      artwork.slug,
      artwork?.collectorSignals,
      contextModule,
      position
    )
  }

  const handleOnGridArtworkPress = (
    _artworkSlug: string,
    artwork?: ArtworkGridItem_artwork$data,
    itemIndex?: number
  ) => {
    if (!artwork) {
      return
    }

    tracking.tappedArtworkGroup(
      artwork.internalID,
      artwork.slug,
      artwork.collectorSignals,
      contextModule,
      itemIndex ?? 0
    )
  }

  const moreHref = getHomeViewSectionHref(viewAll?.href, section)

  const onSectionViewAll = () => {
    tracking.tappedArtworkGroupViewAll(
      contextModule,
      (viewAll?.ownerType || section.ownerType) as ScreenOwnerType
    )
  }

  const onMorePress = () => {
    tracking.tappedArtworkGroupViewAll(
      contextModule,
      (viewAll?.ownerType || section.ownerType) as ScreenOwnerType
    )
  }

  return (
    <Flex {...flexProps}>
      <SectionTitle
        href={moreHref}
        mx={2}
        title={section.component?.title}
        onPress={moreHref ? onSectionViewAll : undefined}
      />

      {shouldShowInGrid ? (
        <HomeViewSectionArtworksGrid
          artworks={artworksForGrid}
          moreHref={moreHref}
          onMorePress={onMorePress}
          onArtworkPress={handleOnGridArtworkPress}
          trackItemImpressions={section.trackItemImpressions}
          contextModule={contextModule}
          // We are using this key to force a re-render to track item impressions again
          key={trackingKey}
        />
      ) : (
        <ArtworkRail
          contextModule={contextModule}
          contextScreenOwnerType={OwnerType.home}
          artworks={artworks}
          onPress={handleOnArtworkPress}
          showSaveIcon
          moreHref={moreHref}
          onMorePress={onMorePress}
          {...(section.trackItemImpressions
            ? {
                onViewableItemsChanged: onViewableItemsChanged,
                viewabilityConfig: viewabilityConfig,
              }
            : {})}
        />
      )}

      <HomeViewSectionSentinel
        contextModule={contextModule}
        sectionType={section.__typename}
        index={index}
      />
    </Flex>
  )
}

const fragment = graphql`
  fragment HomeViewSectionArtworks_section on HomeViewSectionArtworks
  @argumentDefinitions(
    enableHidingDislikedArtworks: { type: "Boolean", defaultValue: false }
    first: { type: "Int", defaultValue: 10 }
  ) {
    __typename
    internalID
    contextModule
    component {
      title
      type
      behaviors {
        viewAll {
          href
          ownerType
        }
      }
    }
    ownerType
    trackItemImpressions
    artworksConnection(first: $first) {
      edges {
        node {
          isDisliked @include(if: $enableHidingDislikedArtworks)
          internalID
          ...ArtworkRail_artworks
          ...GenericGrid_artworks
        }
      }
    }
  }
`

const homeViewSectionArtworksQuery = graphql`
  query HomeViewSectionArtworksQuery($id: String!, $enableHidingDislikedArtworks: Boolean!) {
    homeView {
      section(id: $id) {
        ...HomeViewSectionArtworks_section
          @arguments(enableHidingDislikedArtworks: $enableHidingDislikedArtworks)
      }
    }
  }
`

export const HomeViewSectionArtworksPlaceholder: React.FC<
  FlexProps & { shouldShowInGrid?: boolean }
> = ({ shouldShowInGrid, ...flexProps }) => {
  const randomValue = useMemoizedRandom()

  if (shouldShowInGrid) {
    return <HomeViewSectionArtworksGridPlaceholder {...flexProps} />
  }

  return (
    <Skeleton>
      <Flex {...flexProps}>
        <Flex mx={2}>
          <SkeletonText variant="sm-display">Artworks Rail</SkeletonText>
          <Spacer y={2} />

          <Flex flexDirection="row">
            <Join separator={<Spacer x={2} />}>
              {times(2 + randomValue * 10).map((index) => (
                <Flex key={index}>
                  <SkeletonBox
                    height={ARTWORK_RAIL_CARD_IMAGE_HEIGHT}
                    width={ARTWORK_RAIL_CARD_MIN_WIDTH * 2}
                  />
                  <Spacer y={1} />

                  <Join separator={<Spacer y={0.5} />}>
                    <SkeletonBox height={15} width={60} />
                    <SkeletonBox height={15} width={100} />
                    <SkeletonBox height={15} width={120} />
                    <SkeletonBox height={15} width={80} />
                    <SkeletonBox height={15} width={110} />
                  </Join>
                </Flex>
              ))}
            </Join>
          </Flex>
        </Flex>
      </Flex>
    </Skeleton>
  )
}

// Mirrors what HomeViewSectionArtworksGrid renders: a capped masonry grid followed by the
// "View More" button, so grid sections don't flash a rail-shaped skeleton first.
const HomeViewSectionArtworksGridPlaceholder: React.FC<FlexProps> = (flexProps) => {
  const { width } = useScreenDimensions()
  const numColumns = useNumColumnsMasonry()

  return (
    <Skeleton>
      <Flex {...flexProps}>
        <Flex mx={2}>
          <SkeletonText variant="sm-display">Artworks Grid</SkeletonText>
          <Spacer y={2} />
        </Flex>

        <Flex mx={2} flexDirection="row">
          <GenericGridPlaceholder
            width={width - 40}
            numRows={Math.ceil(GRID_MAX_ARTWORKS_COUNT / numColumns)}
          />
        </Flex>

        <Spacer y={2} />

        <Flex mx={2}>
          <SkeletonBox height={VIEW_MORE_BUTTON_HEIGHT} width="100%" />
        </Flex>
      </Flex>
    </Skeleton>
  )
}

export const HomeViewSectionArtworksQueryRenderer: React.FC<SectionSharedProps> = memo(
  withSuspense({
    // `shouldShowInGrid` is only consumed by the loading fallback, so it is dropped here rather
    // than forwarded on to the section.
    Component: ({ sectionID, index, refetchKey, shouldShowInGrid: _, ...flexProps }) => {
      const enableHidingDislikedArtworks = useFeatureFlag("AREnableHidingDislikedArtworks")
      const liveSectionIDs = useLiveHomeViewSectionIDs()

      const isLiveRefreshRail = liveSectionIDs.includes(sectionID)

      const data = useLazyLoadQuery<HomeViewSectionArtworksQuery>(
        homeViewSectionArtworksQuery,
        {
          id: sectionID,
          enableHidingDislikedArtworks,
        },
        {
          // Live sections refresh via their own forced fetchQuery, so they ignore the shared
          // refetchKey to avoid a double fetch.
          fetchKey: isLiveRefreshRail ? undefined : refetchKey,
          fetchPolicy: "store-and-network",
        }
      )

      if (!data.homeView.section) {
        return null
      }

      return (
        <HomeViewSectionArtworks section={data.homeView.section} index={index} {...flexProps} />
      )
    },
    LoadingFallback: HomeViewSectionArtworksPlaceholder,
    ErrorFallback: NoFallback,
  })
)
