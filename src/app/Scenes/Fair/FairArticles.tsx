import {
  Box,
  Button,
  Image,
  Join,
  Screen,
  SimpleMessage,
  Spacer,
  Text,
  useSpace,
} from "@artsy/palette-mobile"
import { FairArticlesQuery } from "__generated__/FairArticlesQuery.graphql"
import { FairArticles_fair$data } from "__generated__/FairArticles_fair.graphql"
import { RouterLink } from "app/system/navigation/RouterLink"
import { getRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { useScreenDimensions } from "app/utils/hooks"
import { useEnvironment } from "app/utils/hooks/useEnvironment"
import { useMaxHeaderImageHeight } from "app/utils/hooks/useMaxHeaderImageHeight"
import renderWithLoadProgress from "app/utils/renderWithLoadProgress"
import { compact } from "lodash"
import React, { useState } from "react"
import { FlatList, ScrollView } from "react-native"
import { createPaginationContainer, graphql, QueryRenderer, RelayPaginationProp } from "react-relay"
import { FairEditorialShare } from "./Components/FairEditorialShare"

const FAIR2_ARTICLES_PAGE_SIZE = 10
// The title, the author, the date and the share buttons
const ARTICLE_TEXT_HEIGHT = 130

interface FairArticlesQueryRendererProps {
  fairID: string
}

interface FairArticlesProps {
  fair: FairArticles_fair$data
  relay: RelayPaginationProp
}

export const FairArticles: React.FC<FairArticlesProps> = ({ fair, relay }) => {
  const space = useSpace()
  const { width: screenWidth, safeAreaInsets } = useScreenDimensions()
  const articles = fair.articlesConnection?.edges
  const totalCount = fair.articlesConnection?.totalCount ?? 0
  const [isLoading, setIsLoading] = useState(false)
  const webURL = useEnvironment().webURL
  // The text of the first article is inside its picture. What is above the picture needs room: the
  // safe area, which Screen adds below the navigator's header, and a space of 6
  const maxHeroImageHeight = useMaxHeaderImageHeight(0) - safeAreaInsets.top - space(6)
  const maxImageHeight = useMaxHeaderImageHeight(ARTICLE_TEXT_HEIGHT)

  const handlePress = () => {
    if (!relay.hasMore() || relay.isLoading()) {
      return
    }

    setIsLoading(true)

    relay.loadMore(FAIR2_ARTICLES_PAGE_SIZE, (err) => {
      setIsLoading(false)

      if (err) {
        console.error(err)
      }
    })
  }

  if (totalCount === 0) {
    return <SimpleMessage>There aren’t any articles at this time.</SimpleMessage>
  }

  const [{ node: heroArticle }, ...remainingArticles] = compact(articles)

  const imageWidth = screenWidth - space(4)

  return (
    <ScrollView>
      <Box px={2} py={6}>
        <Join separator={<Spacer y={4} />}>
          <RouterLink to={heroArticle?.href}>
            <Box position="relative">
              {!!heroArticle?.thumbnailImage?.url && (
                <Image
                  width={imageWidth}
                  height={Math.min((4 / 3) * imageWidth, maxHeroImageHeight)}
                  src={heroArticle.thumbnailImage.url}
                  testID="fair-articles-hero-image"
                />
              )}
              <Box bg="mono0" pt={2} px={2} width="85%" position="absolute" bottom={0} right={0}>
                <Text variant="sm-display" mb={1}>
                  {heroArticle?.title}
                </Text>

                <Text variant="xs" color="mono60">
                  {heroArticle?.author?.name}
                </Text>

                <Text variant="xs">{heroArticle?.publishedAt}</Text>

                <FairEditorialShare
                  mt={1}
                  subject={heroArticle?.title ?? ""}
                  url={`${webURL}${heroArticle?.href}`}
                />
              </Box>
            </Box>
          </RouterLink>

          <FlatList<(typeof remainingArticles)[number]>
            data={remainingArticles}
            keyExtractor={({ node }, i) => node?.internalID ?? `${i}`}
            ItemSeparatorComponent={() => <Spacer y={4} />}
            renderItem={({ item: { node: article } }) => {
              return (
                <RouterLink to={article?.href}>
                  {!!article?.thumbnailImage?.url && (
                    <Image
                      width={imageWidth}
                      height={Math.min((9 / 16) * imageWidth, maxImageHeight)}
                      src={article?.thumbnailImage?.url}
                    />
                  )}

                  <Box width="95%">
                    <Text variant="sm-display" mt={1} mb={1}>
                      {article?.title}
                    </Text>

                    <Text color="mono60" variant="xs">
                      {article?.author?.name}
                    </Text>

                    <Text variant="xs">{article?.publishedAt}</Text>

                    <FairEditorialShare
                      mt={1}
                      subject={article?.title ?? ""}
                      url={`${webURL}${article?.href}`}
                    />
                  </Box>
                </RouterLink>
              )
            }}
          />

          {totalCount > FAIR2_ARTICLES_PAGE_SIZE && (
            <Button
              variant="fillGray"
              block
              width="100%"
              loading={isLoading}
              onPress={handlePress}
              disabled={!relay.hasMore()}
            >
              Show more
            </Button>
          )}
        </Join>
      </Box>
    </ScrollView>
  )
}

export const FAIR2_ARTICLES_QUERY = graphql`
  query FairArticlesQuery($id: String!, $first: Int!, $after: String) {
    fair(id: $id) @principalField {
      ...FairArticles_fair @arguments(first: $first, after: $after)
    }
  }
`

export const FairArticlesPaginationContainer = createPaginationContainer(
  FairArticles,
  {
    fair: graphql`
      fragment FairArticles_fair on Fair
      @argumentDefinitions(first: { type: "Int" }, after: { type: "String" }) {
        slug
        articlesConnection(first: $first, after: $after)
          @connection(key: "FairArticlesQuery_articlesConnection") {
          totalCount
          edges {
            node {
              internalID
              title
              href
              author {
                name
              }
              publishedAt(format: "MMM Do, YYYY")
              thumbnailTitle
              thumbnailImage {
                url
              }
            }
          }
        }
      }
    `,
  },
  {
    query: FAIR2_ARTICLES_QUERY,
    direction: "forward",
    getVariables({ fair: { slug: id } }, { cursor: after }, { first }) {
      return { first, after, id }
    },
  }
)

export const FairArticlesQueryRenderer: React.FC<FairArticlesQueryRendererProps> = ({ fairID }) => {
  return (
    <Screen>
      <QueryRenderer<FairArticlesQuery>
        environment={getRelayEnvironment()}
        query={FAIR2_ARTICLES_QUERY}
        variables={{ id: fairID, first: FAIR2_ARTICLES_PAGE_SIZE }}
        render={renderWithLoadProgress(FairArticlesPaginationContainer)}
      />
    </Screen>
  )
}
