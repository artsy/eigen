import { Flex, Screen, Spacer, useScreenDimensions, useSpace } from "@artsy/palette-mobile"
import { FlashList } from "@shopify/flash-list"
import { ViewingRoomsListFeatured_featured$key } from "__generated__/ViewingRoomsListFeatured_featured.graphql"
import { ViewingRoomsListQuery } from "__generated__/ViewingRoomsListQuery.graphql"
import { ViewingRoomsList_viewingRooms$key } from "__generated__/ViewingRoomsList_viewingRooms.graphql"
import { SectionTitle } from "app/Components/SectionTitle"
import { PAGE_SIZE } from "app/Components/constants"
import { RailScrollRef } from "app/Scenes/HomeView/Components/types"
import { extractNodes } from "app/utils/extractNodes"
import { PlaceholderBox, PlaceholderText, ProvidePlaceholderContext } from "app/utils/placeholders"
import { ProvideScreenTracking, Schema } from "app/utils/track"
import { clamp, times } from "lodash"
import { Fragment, Suspense, useMemo, useRef, useState } from "react"
import { RefreshControl } from "react-native"
import { graphql, useFragment, useLazyLoadQuery, usePaginationFragment } from "react-relay"
import { featuredFragment, FeaturedRail } from "./Components/ViewingRoomsListFeatured"
import { ViewingRoomsListItem } from "./Components/ViewingRoomsListItem"

const fragmentSpec = graphql`
  fragment ViewingRoomsList_viewingRooms on Query
  @refetchable(queryName: "ViewingRoomsList_viewingRoomsRefetch")
  @argumentDefinitions(count: { type: "Int" }, after: { type: "String" }) {
    viewingRoomsConnection(first: $count, after: $after)
      @connection(key: "ViewingRoomsList_viewingRoomsConnection") {
      edges {
        node {
          internalID
          ...ViewingRoomsListItem_item
        }
      }
    }
  }
`

export const viewingRoomsListScreenQuery = graphql`
  query ViewingRoomsListQuery($count: Int = 10, $after: String) {
    ...ViewingRoomsList_viewingRooms @arguments(count: $count, after: $after)

    featured: viewingRoomsConnection(featured: true) {
      ...ViewingRoomsListFeatured_featured
    }
  }
`

const MIN_COLUMN_WIDTH = 320

/** As many columns as the page has room for, up to three */
const useNumColumns = () => {
  const space = useSpace()
  const { width } = useScreenDimensions()

  return clamp(Math.floor((width - space(2)) / (MIN_COLUMN_WIDTH + space(2))), 1, 3)
}

export const ViewingRoomsList = () => {
  const space = useSpace()

  const queryData = useLazyLoadQuery<ViewingRoomsListQuery>(viewingRoomsListScreenQuery, {
    count: PAGE_SIZE,
  })

  const { data, isLoadingNext, hasNext, loadNext, refetch } = usePaginationFragment<
    ViewingRoomsListQuery,
    ViewingRoomsList_viewingRooms$key
  >(fragmentSpec, queryData)
  // FlashList asks for the next page again whenever it gets a new array, so make one only for new data
  const viewingRooms = useMemo(
    () => extractNodes(data.viewingRoomsConnection),
    [data.viewingRoomsConnection]
  )

  const featuredData = useFragment<ViewingRoomsListFeatured_featured$key>(
    featuredFragment,
    queryData.featured
  )
  const featuredLength = extractNodes(featuredData).length

  const handleLoadMore = () => {
    if (!hasNext || isLoadingNext) {
      return
    }
    loadNext(PAGE_SIZE)
  }

  const [refreshing, setRefreshing] = useState(false)
  const handleRefresh = () => {
    setRefreshing(true)
    refetch({ count: PAGE_SIZE })
    setRefreshing(false)
    scrollRef.current?.scrollToTop()
  }

  const numColumns = useNumColumns()
  const scrollRef = useRef<RailScrollRef>(null)

  return (
    <ProvideScreenTracking info={tracks.screen()}>
      <Flex flexDirection="column" justifyContent="space-between" height="100%">
        <FlashList
          testID="viewing-rooms-list"
          numColumns={numColumns}
          contentContainerStyle={{
            paddingTop: space(2),
          }}
          ListHeaderComponent={
            <>
              {featuredLength > 0 && (
                <>
                  <SectionTitle title="Featured" mx={2} />

                  <FeaturedRail featured={queryData.featured} scrollRef={scrollRef} />
                  <Spacer y={4} />
                </>
              )}
              <SectionTitle title="Latest" mx={2} />
            </>
          }
          data={viewingRooms}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
          keyExtractor={(item) => item.internalID}
          renderItem={({ item, index }) => (
            // The key keeps FlashList from reusing a card, which would not prefetch its new room
            <Flex
              key={item.internalID}
              pl={index % numColumns === 0 ? 2 : 1}
              pr={index % numColumns === numColumns - 1 ? 2 : 1}
            >
              <ViewingRoomsListItem item={item} />
            </Flex>
          )}
          ItemSeparatorComponent={() => <Spacer y={4} />}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={1}
          ListFooterComponent={() =>
            hasNext ? <LoadingMorePlaceholder /> : <Flex height={space(6)} />
          }
        />
      </Flex>
    </ProvideScreenTracking>
  )
}

const tracks = {
  screen: () => ({
    screen: Schema.PageNames.ViewingRoomsList,
    context_screen: Schema.PageNames.ViewingRoomsList,
    context_screen_owner_type: Schema.OwnerEntityTypes.ViewingRoom,
  }),
}

const Placeholder = () => (
  <Flex>
    <Flex ml={2} testID="viewing-rooms-list-placeholder" mt={2}>
      <PlaceholderText width={100 + Math.random() * 100} marginBottom={20} />
      <Flex flexDirection="row">
        {times(4).map((i) => (
          <PlaceholderBox key={i} width={280} height={370} marginRight={15} />
        ))}
      </Flex>
    </Flex>
    <Flex mx={2} mt={4}>
      <PlaceholderText width={100 + Math.random() * 100} marginBottom={20} />
      {times(2).map((i) => (
        <Fragment key={i}>
          <PlaceholderBox width="100%" height={220} />
          <PlaceholderText width={120 + Math.random() * 100} marginTop={10} />
          <PlaceholderText width={80 + Math.random() * 100} marginTop={6} />
        </Fragment>
      ))}
    </Flex>
  </Flex>
)

const LoadingMorePlaceholder = () => (
  <ProvidePlaceholderContext>
    <Flex mx={2} mt={4}>
      {times(2).map((i) => (
        <Fragment key={i}>
          <PlaceholderBox width="100%" height={220} />
          <PlaceholderText width={120 + Math.random() * 100} marginTop={10} />
          <PlaceholderText width={80 + Math.random() * 100} marginTop={6} />
          <Spacer y={4} />
        </Fragment>
      ))}
    </Flex>
  </ProvidePlaceholderContext>
)

export const ViewingRoomsListScreen = () => (
  <Screen safeArea={false}>
    <Suspense fallback={<Placeholder />}>
      <ViewingRoomsList />
    </Suspense>
  </Screen>
)
