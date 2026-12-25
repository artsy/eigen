import { ContextModule, OwnerType } from "@artsy/cohesion"
import { Button, SimpleMessage, Tabs, useScreenDimensions, useSpace } from "@artsy/palette-mobile"
import { BottomSheetScrollView } from "@gorhom/bottom-sheet"
import { ListRenderItem } from "@shopify/flash-list"
import { InfiniteDiscoveryMoreWorksTabQuery } from "__generated__/InfiniteDiscoveryMoreWorksTabQuery.graphql"
import {
  InfiniteDiscoveryMoreWorksTab_artworks$data,
  InfiniteDiscoveryMoreWorksTab_artworks$key,
} from "__generated__/InfiniteDiscoveryMoreWorksTab_artworks.graphql"
import ArtworkGridItem from "app/Components/ArtworkGrids/ArtworkGridItem"
import { PAGE_SIZE } from "app/Components/constants"
import { extractNodes } from "app/utils/extractNodes"
import { withSuspense } from "app/utils/hooks/withSuspense"
import { ON_END_REACHED_THRESHOLD_MASONRY, useNumColumnsMasonry } from "app/utils/masonryHelpers"
import { AnimatedMasonryListFooter } from "app/utils/masonryHelpers/AnimatedMasonryListFooter"
import { PlaceholderGrid } from "app/utils/placeholderGrid"
import { ExtractNodeType } from "app/utils/relayHelpers"
import { useCallback, useMemo } from "react"
import { Platform } from "react-native"
import { graphql, useLazyLoadQuery, usePaginationFragment } from "react-relay"

interface MoreWorksTabProps {
  artworks: InfiniteDiscoveryMoreWorksTab_artworks$key
}

type MoreWorksArtwork = ExtractNodeType<
  InfiniteDiscoveryMoreWorksTab_artworks$data["artworksConnection"]
>

export const MoreWorksTab: React.FC<MoreWorksTabProps> = ({ artworks: _artworks }) => {
  const { data, hasNext, isLoadingNext, loadNext } = usePaginationFragment(fragment, _artworks)
  const space = useSpace()
  const { width } = useScreenDimensions()
  const numColumns = useNumColumnsMasonry()

  const artworks = useMemo(() => extractNodes(data.artworksConnection), [data.artworksConnection])

  const loadMore = useCallback(() => {
    if (hasNext && !isLoadingNext) {
      loadNext(PAGE_SIZE)
    }
  }, [hasNext, isLoadingNext, loadNext])

  const keyExtractor = useCallback((item: MoreWorksArtwork) => item?.internalID, [])

  const renderItem: ListRenderItem<MoreWorksArtwork> = useCallback(
    ({ item, index }) => {
      const imgAspectRatio = item.image?.aspectRatio ?? 1
      const imgWidth = width / numColumns - space(2) - space(1)
      const imgHeight = imgWidth / imgAspectRatio

      return (
        <ArtworkGridItem
          itemIndex={index}
          contextModule={ContextModule.infiniteDiscoveryDrawer}
          contextScreenOwnerType={OwnerType.infiniteDiscoveryArtwork}
          contextScreenOwnerId={item.internalID}
          contextScreenOwnerSlug={item.slug}
          artwork={item}
          height={imgHeight}
        />
      )
    },
    [width, numColumns, space]
  )

  const contentContainerStyle = useMemo(() => ({ paddingHorizontal: space(1) }), [space])

  const listEmptyComponent = useMemo(
    () => <SimpleMessage m={2}>There are no available works.</SimpleMessage>,
    []
  )

  const listFooterComponent = useMemo(
    () =>
      Platform.OS === "android" ? (
        hasNext ? (
          <Button
            mt={2}
            mb={4}
            variant="fillGray"
            size="large"
            block
            onPress={loadMore}
            loading={isLoadingNext}
          >
            Show more
          </Button>
        ) : null
      ) : (
        <AnimatedMasonryListFooter shouldDisplaySpinner={!!hasNext && !!isLoadingNext} />
      ),
    [hasNext, isLoadingNext, loadMore]
  )

  const masonry = (
    <Tabs.Masonry
      data={artworks}
      numColumns={numColumns}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={contentContainerStyle}
      keyExtractor={keyExtractor}
      ListEmptyComponent={listEmptyComponent}
      // Android: this Masonry is nested inside <BottomSheetScrollView>, which makes the inner
      // list believe it is fully visible on mount and fires onEndReached immediately regardless
      // of onEndReachedThreshold. We replace auto-pagination with an explicit "Show more" button
      // so loading more remains user-initiated on Android.
      ListFooterComponent={listFooterComponent}
      // no-op on Android; see ListFooterComponent comment above
      onEndReached={Platform.OS === "ios" ? loadMore : undefined}
      onEndReachedThreshold={ON_END_REACHED_THRESHOLD_MASONRY}
      renderItem={renderItem}
    />
  )

  // wrap the masonry in a scroll view if on Android, otherwise the masonry will not scroll
  return Platform.OS === "ios" ? masonry : <BottomSheetScrollView>{masonry}</BottomSheetScrollView>
}

const fragment = graphql`
  fragment InfiniteDiscoveryMoreWorksTab_artworks on Query
  @refetchable(queryName: "InfiniteDiscoveryMoreWorksQuery")
  @argumentDefinitions(
    count: { type: "Int", defaultValue: 10 }
    cursor: { type: "String" }
    artistIDs: { type: "[String!]" }
  ) {
    artworksConnection(
      first: $count
      after: $cursor
      artistIDs: $artistIDs
      sort: "-decayed_merch"
    ) @connection(key: "InfiniteDiscoveryMoreWorks_artworksConnection") {
      edges {
        node {
          ...ArtworkGridItem_artwork @arguments(includeAllImages: false)
          internalID
          slug
          image(includeAll: false) {
            aspectRatio
          }
        }
      }
    }
  }
`

const infiniteDiscoveryMoreWorksQuery = graphql`
  query InfiniteDiscoveryMoreWorksTabQuery($artistIDs: [String!]!) {
    ...InfiniteDiscoveryMoreWorksTab_artworks @arguments(artistIDs: $artistIDs)
  }
`

interface InfiniteDiscoveryMoreWorksTabProps {
  artistIDs: string[]
}

export const InfiniteDiscoveryMoreWorksTab: React.FC<InfiniteDiscoveryMoreWorksTabProps> = withSuspense({
  Component: ({ artistIDs }) => {
    const data = useLazyLoadQuery<InfiniteDiscoveryMoreWorksTabQuery>(
      infiniteDiscoveryMoreWorksQuery,
      {
        artistIDs,
      }
    )

    if (!data) {
      return (
        <Tabs.ScrollView>
          <SimpleMessage m={2}>Cannot load more works.</SimpleMessage>
        </Tabs.ScrollView>
      )
    }

    return <MoreWorksTab artworks={data} />
  },
  LoadingFallback: () => {
    return <InfiniteDiscoveryMoreWorksTabSkeleton />
  },
  ErrorFallback: () => {
    return <InfiniteDiscoveryMoreWorksTabErrorFallback />
  },
})

const InfiniteDiscoveryMoreWorksTabSkeleton: React.FC<{}> = () => {
  const space = useSpace()

  return (
    <Tabs.ScrollView contentContainerStyle={{ marginTop: space(2) }}>
      <PlaceholderGrid />
    </Tabs.ScrollView>
  )
}

const InfiniteDiscoveryMoreWorksTabErrorFallback: React.FC<{}> = () => {
  const space = useSpace()

  return (
    <Tabs.ScrollView contentContainerStyle={{ marginTop: space(2) }}>
      <SimpleMessage m={2}>Cannot load more works.</SimpleMessage>
    </Tabs.ScrollView>
  )
}
