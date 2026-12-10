import { OwnerType } from "@artsy/cohesion"
import {
  Box,
  Flex,
  Screen,
  Separator,
  SkeletonBox,
  SkeletonText,
  useScreenDimensions,
  useSpace,
} from "@artsy/palette-mobile"
import { ArtworkListQuery } from "__generated__/ArtworkListQuery.graphql"
import { ArtworkList_artworksConnection$key } from "__generated__/ArtworkList_artworksConnection.graphql"
import { GenericGridPlaceholder } from "app/Components/ArtworkGrids/GenericGrid"
import { MasonryInfiniteScrollArtworkGrid } from "app/Components/ArtworkGrids/MasonryInfiniteScrollArtworkGrid"
import { ArtworkListProvider } from "app/Components/ArtworkLists/ArtworkListContext"
import {
  DEFAULT_SORT_OPTION,
  SORT_OPTIONS,
} from "app/Components/ArtworkLists/artworkListSortOptions"
import { SortByModal } from "app/Components/SortByModal/SortByModal"
import { PAGE_SIZE } from "app/Components/constants"
import { ArtworkListArtworksGridHeader } from "app/Scenes/ArtworkList/ArtworkListArtworksGridHeader"
import { ArtworkListEmptyState } from "app/Scenes/ArtworkList/ArtworkListEmptyState"
import { ArtworkListHeader } from "app/Scenes/ArtworkList/ArtworkListHeader"
import { useArtworkListSort } from "app/Scenes/ArtworkList/useArtworkListSort"
import { extractNodes } from "app/utils/extractNodes"
import { ProvidePlaceholderContext } from "app/utils/placeholders"
import { useRefreshControl } from "app/utils/refreshHelpers"
import { ProvideScreenTrackingWithCohesionSchema } from "app/utils/track"
import { screen } from "app/utils/track/helpers"
import { Suspense } from "react"
import { graphql, useLazyLoadQuery, usePaginationFragment } from "react-relay"

interface ArtworkListScreenProps {
  listID: string
}

export const artworkListVariables = { count: PAGE_SIZE, sort: DEFAULT_SORT_OPTION }

export const ArtworkList: React.FC<ArtworkListScreenProps> = ({ listID }) => {
  const queryData = useLazyLoadQuery<ArtworkListQuery>(
    ArtworkListScreenQuery,
    {
      listID,
      ...artworkListVariables,
    },
    {
      fetchPolicy: "store-and-network",
      // Lists change whenever artworks are saved or removed, so don't serve a cached network response
      networkCacheConfig: { force: true },
    }
  )

  const { data, loadNext, hasNext, isLoadingNext, refetch } = usePaginationFragment<
    ArtworkListQuery,
    ArtworkList_artworksConnection$key
  >(artworkListFragment, queryData.me)

  const {
    sortModalVisible,
    selectedSortValue,
    fetchedSortValue,
    openSortModal,
    handleSortByModalClosed,
    handleSelectOption,
  } = useArtworkListSort(refetch)

  const RefreshControl = useRefreshControl(refetch, { sort: selectedSortValue })

  const artworkList = data?.artworkList
  const artworksCount = artworkList?.artworks?.totalCount ?? 0
  const artworks = extractNodes(data?.artworkList?.artworks)

  if (artworksCount === 0) {
    return <ArtworkListEmptyState me={queryData.me} refreshControl={RefreshControl} />
  }

  return (
    <ArtworkListProvider artworkListID={listID}>
      <ArtworkListHeader me={queryData.me} />

      <MasonryInfiniteScrollArtworkGrid
        // FlashList keeps the first visible artwork in place when the data changes
        // (maintainVisibleContentPosition). After a re-sort that would scroll the list to wherever
        // that artwork moved, so start a fresh list at the top whenever the sort changes.
        key={fetchedSortValue}
        artworks={artworks}
        loadMore={(pageSize) => loadNext(pageSize)}
        hasMore={hasNext}
        isLoading={isLoadingNext}
        ListHeaderComponent={
          <Box mx={-1}>
            <ArtworkListArtworksGridHeader
              title={artworkList?.name ?? ""}
              artworksCount={artworksCount}
              shareableWithPartners={artworkList?.shareableWithPartners ?? false}
              onSortButtonPress={openSortModal}
            />
          </Box>
        }
        refreshControl={RefreshControl}
      />

      <SortByModal
        visible={sortModalVisible}
        options={SORT_OPTIONS}
        selectedValue={selectedSortValue}
        onSelectOption={handleSelectOption}
        onModalFinishedClosing={handleSortByModalClosed}
      />
    </ArtworkListProvider>
  )
}

export const ArtworkListScreenQuery = graphql`
  query ArtworkListQuery(
    $listID: String!
    $count: Int
    $after: String
    $sort: CollectionArtworkSorts
  ) {
    me {
      ...ArtworkList_artworksConnection
        @arguments(listID: $listID, count: $count, after: $after, sort: $sort)
      ...ArtworkListEmptyState_me @arguments(listID: $listID)
      ...ArtworkListHeader_me @arguments(listID: $listID)
    }
  }
`

const artworkListFragment = graphql`
  fragment ArtworkList_artworksConnection on Me
  @refetchable(queryName: "ArtworkList_artworksConnectionRefetch")
  @argumentDefinitions(
    listID: { type: "String!" }
    count: { type: "Int", defaultValue: 10 }
    after: { type: "String" }
    sort: { type: "CollectionArtworkSorts" }
  ) {
    artworkList: collection(id: $listID) {
      internalID
      name
      default
      shareableWithPartners

      artworks: artworksConnection(first: $count, after: $after, sort: $sort)
        @connection(key: "ArtworkList_artworks") {
        totalCount
        edges {
          node {
            id
            slug
            image(includeAll: false) {
              aspectRatio
              blurhash
            }
            ...ArtworkGridItem_artwork @arguments(includeAllImages: false)
          }
        }
      }
    }
  }
`

export const ArtworkListScreen: React.FC<ArtworkListScreenProps> = (props) => {
  return (
    <Screen>
      <ProvideScreenTrackingWithCohesionSchema
        info={screen({
          context_screen_owner_type: OwnerType.artworkList,
          context_screen_owner_id: props.listID,
        })}
      >
        <Suspense fallback={<ArtworkListPlaceholder />}>
          <ArtworkList {...props} />
        </Suspense>
      </ProvideScreenTrackingWithCohesionSchema>
    </Screen>
  )
}

const ArtworkListPlaceholder = () => {
  const screen = useScreenDimensions()
  const space = useSpace()

  return (
    <ProvidePlaceholderContext>
      <ArtworkListHeader me={null} />

      <Flex px={2}>
        <SkeletonText mb={2} variant="lg">
          Saved Artworks
        </SkeletonText>
        <Separator borderColor="mono10" mt={1} mb={2} />
        <Flex justifyContent="space-between" flexDirection="row" mb={2}>
          <SkeletonText variant="xs">3 Artworks</SkeletonText>
          <SkeletonBox width={80} height={22} />
        </Flex>
        <GenericGridPlaceholder width={screen.width - space(4)} />
      </Flex>
    </ProvidePlaceholderContext>
  )
}
