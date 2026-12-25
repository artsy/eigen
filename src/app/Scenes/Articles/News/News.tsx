import { ActionType, ContextModule, OwnerType } from "@artsy/cohesion"
import { Screen } from "@artsy/palette-mobile"
import { ArticleCard_article$data } from "__generated__/ArticleCard_article.graphql"
import { ArticleSorts } from "__generated__/ArticlesQuery.graphql"
import { NewsQuery } from "__generated__/NewsQuery.graphql"
import { News_articlesConnection$key } from "__generated__/News_articlesConnection.graphql"
import { CardsWithMetaDataListPlaceholder as NewsPlaceholder } from "app/Components/Cards/CardWithMetaData"
import { LoadFailureView } from "app/Components/LoadFailureView"
import { ArticlesList } from "app/Scenes/Articles/ArticlesList"
import { goBack } from "app/system/navigation/navigate"
import { extractNodes } from "app/utils/extractNodes"
import { withSuspense } from "app/utils/hooks/withSuspense"
import { ProvideScreenTrackingWithCohesionSchema } from "app/utils/track"
import { screen } from "app/utils/track/helpers"
import { useMemo, useState } from "react"
import { useLazyLoadQuery, usePaginationFragment, graphql } from "react-relay"
import { useTracking } from "react-tracking"

export const News: React.FC<{ retryKey?: number }> = ({ retryKey = 0 }) => {
  const queryData = useLazyLoadQuery<NewsQuery>(NewsScreenQuery, newsArticlesQueryVariables, {
    fetchKey: retryKey,
    // After a failed load (e.g. offline), go to the network instead of reusing the failed request
    fetchPolicy: retryKey > 0 ? "network-only" : undefined,
  })

  const { data, loadNext, hasNext, isLoadingNext, refetch } = usePaginationFragment<
    NewsQuery,
    News_articlesConnection$key
  >(newsArticlesConnectionFragment, queryData)

  const [refreshing, setRefreshing] = useState(false)
  const tracking = useTracking()

  const handleLoadMore = () => {
    if (!hasNext || isLoadingNext) {
      return
    }

    loadNext(newsArticlesQueryVariables.count)
  }

  const handleRefresh = () => {
    setRefreshing(true)
    refetch({})
    setRefreshing(false)
  }

  const handleOnPress = (article: ArticleCard_article$data) => {
    const tapEvent = tracks.tapArticlesListItem(article.internalID, article.slug || "")
    tracking.trackEvent(tapEvent)
  }

  // FlashList asks for the next page again whenever it gets a new array, so make one only for new data
  const articles = useMemo(() => extractNodes(data.articlesConnection), [data.articlesConnection])

  return (
    <Screen>
      <ProvideScreenTrackingWithCohesionSchema
        info={screen({
          context_screen_owner_type: OwnerType.marketNews,
        })}
      >
        <Screen.AnimatedHeader onBack={goBack} title="News" />
        <Screen.StickySubHeader title="News" />
        <Screen.Body fullwidth>
          <ArticlesList
            articles={articles as any}
            isLoading={() => isLoadingNext}
            hasMore={() => hasNext}
            refreshing={refreshing}
            handleLoadMore={handleLoadMore}
            handleRefresh={handleRefresh}
            handleOnPress={handleOnPress}
          />
        </Screen.Body>
      </ProvideScreenTrackingWithCohesionSchema>
    </Screen>
  )
}

const NewsContent = withSuspense<{ retryKey: number; onRetry: () => void }>({
  Component: ({ retryKey }) => <News retryKey={retryKey} />,
  LoadingFallback: () => <NewsPlaceholder title="News" />,
  ErrorFallback: (fallbackProps, { onRetry }) => (
    <LoadFailureView
      onRetry={() => {
        onRetry()
        fallbackProps.resetErrorBoundary()
      }}
      // The News route has no native header, so the error state needs its own way back
      showBackButton
      error={fallbackProps.error}
      trackErrorBoundary={false}
    />
  ),
})

// Relay keeps a failed query in its cache, so a retry needs a new fetchKey to refetch.
export const NewsScreen: React.FC = () => {
  const [retryKey, setRetryKey] = useState(0)

  return <NewsContent retryKey={retryKey} onRetry={() => setRetryKey((key) => key + 1)} />
}

export const NewsScreenQuery = graphql`
  query NewsQuery($count: Int, $after: String, $sort: ArticleSorts) {
    ...News_articlesConnection @arguments(count: $count, after: $after, sort: $sort)
  }
`

export const newsArticlesQueryVariables = {
  count: 10,
  sort: "PUBLISHED_AT_DESC" as ArticleSorts,
}

const newsArticlesConnectionFragment = graphql`
  fragment News_articlesConnection on Query
  @refetchable(queryName: "News_articlesConnectionRefetch")
  @argumentDefinitions(
    count: { type: "Int", defaultValue: 10 }
    after: { type: "String" }
    sort: { type: "ArticleSorts" }
  ) {
    articlesConnection(first: $count, after: $after, sort: $sort, layout: NEWS)
      @connection(key: "News_articlesConnection") {
      edges {
        cursor
        node {
          internalID
          slug
          ...ArticleCard_article
        }
      }
    }
  }
`

export const tracks = {
  tapArticlesListItem: (articleId: string, articleSlug: string) => ({
    action: ActionType.tappedArticleGroup,
    context_module: ContextModule.articles,
    context_screen_owner_type: OwnerType.marketNews,
    destination_screen_owner_type: OwnerType.article,
    destination_screen_owner_id: articleId,
    destination_screen_owner_slug: articleSlug,
  }),
}
