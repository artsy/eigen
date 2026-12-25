import { OwnerType } from "@artsy/cohesion"
import { Box, Flex, Tabs, useScreenDimensions, useSpace } from "@artsy/palette-mobile"
import { FlashListRef, ListRenderItem } from "@shopify/flash-list"
import {
  ArtistSeriesArtworks_artistSeries$data,
  ArtistSeriesArtworks_artistSeries$key,
} from "__generated__/ArtistSeriesArtworks_artistSeries.graphql"
import { ArtworkFilterNavigator, FilterModalMode } from "app/Components/ArtworkFilter"
import { ArtworksFiltersStore } from "app/Components/ArtworkFilter/ArtworkFilterStore"
import { SavedSearchEntity } from "app/Components/ArtworkFilter/SavedSearch/types"
import { useArtworkFilters } from "app/Components/ArtworkFilter/useArtworkFilters"
import ArtworkGridItem from "app/Components/ArtworkGrids/ArtworkGridItem"
import { FilteredArtworkGridZeroState } from "app/Components/ArtworkGrids/FilteredArtworkGridZeroState"
import { HeaderArtworksFilterWithTotalArtworks } from "app/Components/HeaderArtworksFilter/HeaderArtworksFilterWithTotalArtworks"
import { extractNodes } from "app/utils/extractNodes"
import { ON_END_REACHED_THRESHOLD_MASONRY, useNumColumnsMasonry } from "app/utils/masonryHelpers"
import { AnimatedMasonryListFooter } from "app/utils/masonryHelpers/AnimatedMasonryListFooter"
import { ExtractNodeType } from "app/utils/relayHelpers"
import { Schema } from "app/utils/track"
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { graphql, usePaginationFragment } from "react-relay"
import { useTracking } from "react-tracking"

interface ArtistSeriesArtworksProps {
  artistSeries: ArtistSeriesArtworks_artistSeries$key
}

const PAGE_SIZE = 10

type Artworks = ExtractNodeType<ArtistSeriesArtworks_artistSeries$data["artistSeriesArtworks"]>

export const ArtistSeriesArtworks: React.FC<ArtistSeriesArtworksProps> = ({ artistSeries }) => {
  const { data, isLoadingNext, hasNext, loadNext, refetch } = usePaginationFragment(
    fragment,
    artistSeries
  )
  const tracking = useTracking()
  const { width } = useScreenDimensions()
  const numColumns = useNumColumnsMasonry()
  const space = useSpace()
  const [isFilterArtworksModalVisible, setFilterArtworkModalVisible] = useState(false)

  const artworks = data?.artistSeriesArtworks
  const artworksTotal = artworks?.counts?.total ?? 0
  const artworksList = useMemo(
    () => extractNodes(data.artistSeriesArtworks),
    [data.artistSeriesArtworks]
  )
  const shouldDisplaySpinner = isLoadingNext && hasNext

  // Alerts created from the series filter are for the series' artist, narrowed to this series
  const seriesArtist = data.artists?.[0]
  const savedSearchEntity: SavedSearchEntity | undefined = seriesArtist
    ? {
        artists: [{ id: seriesArtist.internalID, name: seriesArtist.name ?? "" }],
        owner: { type: OwnerType.artistSeries, id: data.internalID, slug: data.slug },
      }
    : undefined
  const gridRef = useRef<FlashListRef<(typeof artworksList)[0]>>(null)
  const setFiltersCountAction = ArtworksFiltersStore.useStoreActions(
    (state) => state.setFiltersCountAction
  )

  useArtworkFilters({
    refetch,
    aggregations: artworks?.aggregations,
    componentPath: "ArtistSeries/ArtistSeriesArtworks",
    pageSize: PAGE_SIZE,
  })

  useEffect(() => {
    setFiltersCountAction({
      total: artworksTotal,
      followedArtists: null,
    })
  }, [artworksTotal])

  const openFilterArtworksModal = useCallback(() => {
    tracking.trackEvent(tracks.openFilterWindow(data.id, data.slug))

    setFilterArtworkModalVisible(true)
  }, [tracking, data.id, data.slug])

  const closeFilterArtworksModal = useCallback(() => {
    tracking.trackEvent(tracks.closeFilterWindow(data.id, data.slug))

    setFilterArtworkModalVisible(false)
  }, [tracking, data.id, data.slug])

  const loadMore = useCallback(() => {
    if (!isLoadingNext && hasNext) {
      loadNext(PAGE_SIZE, {
        onComplete: (error) => {
          if (error) {
            console.error("ArtistSeriesArtworks.tsx", error.message)
          }
        },
      })
    }
  }, [isLoadingNext, hasNext])

  const trackClear = useCallback(
    (id: string, slug: string) => {
      tracking.trackEvent(tracks.clearFilters(id, slug))
    },
    [tracking]
  )

  const renderItem: ListRenderItem<Artworks> = useCallback(
    ({ item, index }) => {
      const imgAspectRatio = item.image?.aspectRatio ?? 1
      const imgWidth = width / numColumns - space(2) - space(1)
      const imgHeight = imgWidth / imgAspectRatio

      return (
        <ArtworkGridItem
          itemIndex={index}
          contextScreenOwnerType={OwnerType.artistSeries}
          contextScreenOwnerId={data.internalID}
          contextScreenOwnerSlug={data.slug}
          artwork={item}
          height={imgHeight}
        />
      )
    },
    [width, numColumns, space, data.internalID, data.slug]
  )

  const contentContainerStyle = useMemo(() => ({ paddingHorizontal: space(1) }), [space])

  const listEmptyComponent = useMemo(
    () => (
      <Box mb="80px" pt={2}>
        <FilteredArtworkGridZeroState
          id={data.internalID}
          slug={data.slug}
          trackClear={trackClear}
        />
      </Box>
    ),
    [data.internalID, data.slug, trackClear]
  )

  const listHeaderComponent = useMemo(
    () => (
      <Flex px={1}>
        <Tabs.SubTabBar>
          <HeaderArtworksFilterWithTotalArtworks onPress={openFilterArtworksModal} />
        </Tabs.SubTabBar>
      </Flex>
    ),
    [openFilterArtworksModal]
  )

  const listFooterComponent = useMemo(
    () => <AnimatedMasonryListFooter shouldDisplaySpinner={shouldDisplaySpinner} />,
    [shouldDisplaySpinner]
  )

  return (
    <>
      <Tabs.Masonry
        testID="ArtistSeriesArtworksGrid"
        data={artworksList}
        numColumns={numColumns}
        keyboardShouldPersistTaps="handled"
        innerRef={gridRef}
        ListEmptyComponent={listEmptyComponent}
        keyExtractor={(item) => item?.id}
        renderItem={renderItem}
        onEndReached={loadMore}
        onEndReachedThreshold={ON_END_REACHED_THRESHOLD_MASONRY}
        // need to pass zIndex: 1 here in order for the SubTabBar to
        // be visible above list content
        ListHeaderComponentStyle={{ zIndex: 1 }}
        contentContainerStyle={contentContainerStyle}
        ListHeaderComponent={listHeaderComponent}
        ListFooterComponent={listFooterComponent}
      />
      <ArtworkFilterNavigator
        id={data.internalID}
        slug={data.slug}
        visible={!!isFilterArtworksModalVisible}
        name={data.title ?? ""}
        exitModal={closeFilterArtworksModal}
        closeModal={closeFilterArtworksModal}
        mode={FilterModalMode.ArtistSeries}
        shouldShowCreateAlertButton
        savedSearchEntity={savedSearchEntity}
        savedSearchCriteria={savedSearchEntity ? { artistSeriesIDs: [data.slug] } : undefined}
      />
    </>
  )
}

const fragment = graphql`
  fragment ArtistSeriesArtworks_artistSeries on ArtistSeries
  @refetchable(queryName: "ArtistSeriesArtworksPaginationQuery")
  @argumentDefinitions(
    count: { type: "Int", defaultValue: 20 }
    cursor: { type: "String" }
    input: { type: "FilterArtworksInput" }
  ) {
    title
    slug
    internalID
    artists(size: 1) {
      internalID
      name
    }
    artistSeriesArtworks: filterArtworksConnection(
      first: $count
      after: $cursor
      aggregations: [
        LOCATION_CITY
        MAJOR_PERIOD
        MATERIALS_TERMS
        MEDIUM
        PARTNER
        SIMPLE_PRICE_HISTOGRAM
      ]
      input: $input
    ) @connection(key: "ArtistSeries_artistSeriesArtworks") {
      aggregations {
        slice
        counts {
          count
          name
          value
        }
      }
      counts {
        total
      }
      edges {
        node {
          id
          slug
          image(includeAll: false) {
            aspectRatio
          }
          ...ArtworkGridItem_artwork @arguments(includeAllImages: false)
        }
      }
    }
  }
`
const tracks = {
  clearFilters: (id: string, slug: string) => ({
    action_name: "clearFilters",
    context_screen: Schema.ContextModules.ArtworkGrid,
    context_screen_owner_type: Schema.OwnerEntityTypes.ArtistSeries,
    context_screen_owner_id: id,
    context_screen_owner_slug: slug,
    action_type: Schema.ActionTypes.Tap,
  }),
  openFilterWindow: (id: string, slug: string) => ({
    action_name: "filter",
    context_screen_owner_type: Schema.OwnerEntityTypes.ArtistSeries,
    context_screen: Schema.PageNames.ArtistSeriesPage,
    context_screen_owner_id: id,
    context_screen_owner_slug: slug,
    action_type: Schema.ActionTypes.Tap,
  }),
  closeFilterWindow: (id: string, slug: string) => ({
    action_name: "closeFilterWindow",
    context_screen_owner_type: Schema.OwnerEntityTypes.ArtistSeries,
    context_screen: Schema.PageNames.ArtistSeriesPage,
    context_screen_owner_id: id,
    context_screen_owner_slug: slug,
    action_type: Schema.ActionTypes.Tap,
  }),
}
