import { CloseIcon } from "@artsy/icons/native"
import { Flex, Text, Touchable, useScreenDimensions } from "@artsy/palette-mobile"
import { FlashList, ViewToken } from "@shopify/flash-list"
import {
  ArticleSlideShow_article$data,
  ArticleSlideShow_article$key,
} from "__generated__/ArticleSlideShow_article.graphql"
import { ArticleSlideShowCaption } from "app/Scenes/ArticleSlideShow/Components/ArticleSlideShowCaption"
import { ArticleSlideShowImage } from "app/Scenes/ArticleSlideShow/Components/ArticleSlideShowImage"
import { goBack } from "app/system/navigation/navigate"
import { compact } from "lodash"
import { MotiView } from "moti"
import { useCallback, useMemo, useState } from "react"
import { graphql, useFragment } from "react-relay"

const TITLE_MIN_HEIGHT = 140

const VIEWABILITY_CONFIG = {
  waitForInteraction: true,
  itemVisiblePercentThreshold: 55,
}

interface ArticleSlideShowProps {
  coverId: string
  article: ArticleSlideShow_article$key
}

export const ArticleSlideShow: React.FC<ArticleSlideShowProps> = ({ article, coverId }) => {
  const [currentSlide, setCurrentSlide] = useState<null | number>(null)
  const { width } = useScreenDimensions()
  const data = useFragment(fragment, article)

  const figures = useMemo(() => getFigures(data), [data?.sections])

  // Finds the index of the given figure ID to start the gallery at
  const initialCursor = figures.findIndex((figure) => {
    if (
      figure.__typename === "Artwork" ||
      figure.__typename === "ArticleImageSection" ||
      figure.__typename === "ArticleUnpublishedArtwork"
    ) {
      return figure.id === coverId
    }
  })

  // Start at the first slide when the cover isn't in the list (e.g. opened without a coverId)
  const initialIndex = Math.max(initialCursor, 0)
  const currentIndex = currentSlide ?? initialIndex
  const currentFigure = figures[currentIndex]

  // Keep this callback stable: it must not depend on state
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<unknown>[] }) => {
      const index = viewableItems[0]?.index
      if (index !== null && index !== undefined) {
        setCurrentSlide(index)
      }
    },
    []
  )

  if (!data) {
    return null
  }

  const title =
    currentFigure?.section.__typename === "ArticleSectionImageSet" && currentFigure.section?.title
      ? currentFigure.section.title
      : ""

  return (
    <Flex flex={1}>
      <Flex flexDirection="row" p={2} justifyContent="space-between" minHeight={TITLE_MIN_HEIGHT}>
        <MotiView
          from={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          style={{ flex: 1 }}
        >
          <Text variant="lg-display" pr={2}>
            {title}
          </Text>
        </MotiView>

        <Touchable accessibilityRole="button" accessibilityLabel="Close" onPress={() => goBack()}>
          <CloseIcon height={24} width={24} />
        </Touchable>
      </Flex>

      <FlashList
        accessibilityLabel="Image and description rail"
        // A horizontal FlashList doesn't take its parent's size on its own (no flex: 1)
        style={{ flex: 1 }}
        data={figures}
        horizontal
        pagingEnabled
        // Without these, a quick swipe on Android carries the list past several slides
        disableIntervalMomentum
        decelerationRate="fast"
        // On by default in FlashList v2, for lists that get items added at the top. Slides never do,
        // and keeping it on makes the pager jump back to an earlier slide
        maintainVisibleContentPosition={{ disabled: true }}
        showsHorizontalScrollIndicator={false}
        keyExtractor={({ id }) => `ArticleSlideShowItem-${id}`}
        initialScrollIndex={initialIndex}
        viewabilityConfig={VIEWABILITY_CONFIG}
        onViewableItemsChanged={onViewableItemsChanged}
        renderItem={({ item, index }) => {
          // Horizontal cells are rows whose height is the list's height (minHeight). A slide with a
          // width stretches to that height; don't add flex={1}: in a row its flexBasis: 0 overrides
          // the width, so every slide measures 0 wide and they all render on top of each other
          return (
            <Flex width={width} testID="slideshow-slide">
              <ArticleSlideShowImage figure={item} />

              <Flex p={4} flexDirection="row" alignItems="center" justifyContent="space-between">
                <ArticleSlideShowCaption figure={item} />
                <Text>{`${index + 1} of ${figures.length}`}</Text>
              </Flex>
            </Flex>
          )
        }}
      />
    </Flex>
  )
}

const fragment = graphql`
  fragment ArticleSlideShow_article on Article {
    sections {
      __typename
      ... on ArticleSectionImageCollection {
        figures {
          ...ArticleSlideShowImage_figure
          ...ArticleSlideShowCaption_figure
          __typename
          ... on Artwork {
            id
          }
          ... on ArticleImageSection {
            id
          }
          ... on ArticleUnpublishedArtwork {
            id
          }
        }
      }
      ... on ArticleSectionImageSet {
        title
        figures {
          ...ArticleSlideShowImage_figure
          ...ArticleSlideShowCaption_figure
          __typename
          ... on Artwork {
            id
          }
          ... on ArticleImageSection {
            id
          }
        }
      }
    }
  }
`

export const getFigures = (data: ArticleSlideShow_article$data) => {
  return compact(
    data.sections.flatMap((section) => {
      if (
        section.__typename === "ArticleSectionImageSet" ||
        section.__typename === "ArticleSectionImageCollection"
      ) {
        return section.figures.map((figure) => ({ ...figure, section }))
      }
    })
  )
}
