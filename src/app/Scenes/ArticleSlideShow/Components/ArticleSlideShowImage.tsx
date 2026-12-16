import { Flex, Image, Spinner } from "@artsy/palette-mobile"
import { ArticleSlideShowImage_figure$key } from "__generated__/ArticleSlideShowImage_figure.graphql"
import { sizeToFit } from "app/utils/useSizeToFit"
import { useMemo, useState } from "react"
import { LayoutChangeEvent } from "react-native"
import { useFragment, graphql } from "react-relay"

interface ArticleSlideShowImageProps {
  figure: ArticleSlideShowImage_figure$key
  hideLeftArrow?: boolean
  hideRightArrow?: boolean
}

export const ArticleSlideShowImage: React.FC<ArticleSlideShowImageProps> = ({ figure }) => {
  const [viewSize, setViewSize] = useState({ height: 0, width: 0 })
  const data = useFragment(fragment, figure)
  const typename = data?.__typename

  const size = useMemo(() => {
    if (!data || data.__typename === "%other" || !data.image) {
      return null
    }

    return getSlideImageSize(data.image, viewSize)
  }, [data, viewSize])

  if (
    !typename ||
    (typename !== "ArticleImageSection" &&
      typename !== "ArticleUnpublishedArtwork" &&
      typename !== "Artwork")
  ) {
    return null
  }

  const image = data.image?.url

  // Some artworks have no image: show the same gray block as an image that's still loading, so the
  // slide doesn't look empty and the caption stays at the bottom
  if (!image || !size) {
    return <Flex flex={1} bg="mono10" testID="image-placeholder" />
  }

  const handleLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { height, width } = nativeEvent.layout
    if (height !== viewSize.height || width !== viewSize.width) {
      setViewSize({ width, height })
    }
  }

  return (
    <Flex flex={1} onLayout={handleLayout} testID="image-container">
      {/* Absolutely positioned so the image never adds to the slide's height: a horizontal FlashList
          only gives the slide a minimum height, so a tall image would push the caption (and its
          "View Artwork" button) off the screen */}
      <Flex
        position="absolute"
        top={0}
        right={0}
        bottom={0}
        left={0}
        justifyContent="center"
        alignItems="center"
      >
        {viewSize.height === 0 || viewSize.width === 0 ? (
          <Spinner />
        ) : (
          <Image
            src={image}
            width={size.width}
            height={size.height}
            resizeMode="contain"
            testID="slide-image"
          />
        )}
      </Flex>
    </Flex>
  )
}

const fragment = graphql`
  fragment ArticleSlideShowImage_figure on ArticleSectionImageCollectionFigure {
    __typename
    ... on Artwork {
      image {
        width
        height
        aspectRatio
        url(version: ["main", "normalized", "larger", "large"])
      }
    }
    ... on ArticleImageSection {
      image {
        width
        height
        aspectRatio
        url(version: ["main", "normalized", "larger", "large"])
      }
    }
    ... on ArticleUnpublishedArtwork {
      image {
        width
        height
        aspectRatio
        url(version: ["main", "normalized", "larger", "large"])
      }
    }
  }
`

interface Size {
  width: number
  height: number
}

const isValidLength = (value?: number | null): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0

/**
 * Some article images come without `width`/`height`. Fall back to their aspect ratio, and failing
 * that fill the slide (the image is drawn with `resizeMode="contain"`), so the image never gets a
 * zero, negative or NaN size.
 */
export const getSlideImageSize = (
  image: { width?: number | null; height?: number | null; aspectRatio?: number | null },
  container: Size
): Size => {
  let imageSize: Size = container

  if (isValidLength(image.width) && isValidLength(image.height)) {
    imageSize = { width: image.width, height: image.height }
  } else if (isValidLength(image.aspectRatio)) {
    imageSize = { width: container.width, height: container.width / image.aspectRatio }
  }

  const size = sizeToFit(imageSize, container)

  return isValidLength(size.width) && isValidLength(size.height) ? size : container
}
