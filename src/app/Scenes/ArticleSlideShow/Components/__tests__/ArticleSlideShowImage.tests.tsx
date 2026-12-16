import { fireEvent, screen } from "@testing-library/react-native"
import { getFigures } from "app/Scenes/ArticleSlideShow/Components/ArticleSlideShow"
import {
  ArticleSlideShowImage,
  getSlideImageSize,
} from "app/Scenes/ArticleSlideShow/Components/ArticleSlideShowImage"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

describe("ArticleSlideShowImage", () => {
  const { renderWithRelay } = setupTestWrapper({
    Component: (props: any) => {
      const figures = !!props?.article?.sections ? getFigures(props.article) : []

      return <ArticleSlideShowImage figure={figures[0] ?? null} />
    },
    query: graphql`
      query ArticleSlideShowImageTestQuery @relay_test_operation {
        article(id: "article-id") {
          sections {
            __typename
            ... on ArticleSectionImageCollection {
              figures {
                ...ArticleSlideShowImage_figure
              }
            }
            ... on ArticleSectionImageSet {
              figures {
                ...ArticleSlideShowImage_figure
              }
            }
          }
        }
      }
    `,
  })

  it("renders Artwork", async () => {
    await renderWithRelay({
      Article: () => article,
      ArticleSectionImageCollectionFigure: () => ({
        __typename: "Artwork",
      }),
      Artwork: () => ({ image }),
    })

    await fireEvent(screen.getByTestId("image-container"), "layout", layoutEvent)

    expect(screen.getByTestId("slide-image")).toBeOnTheScreen()
  })

  it("renders ArticleImageSection", async () => {
    await renderWithRelay({
      Article: () => article,
      ArticleSectionImageCollectionFigure: () => ({
        __typename: "ArticleImageSection",
      }),
      ArticleImageSection: () => ({ image }),
    })

    await fireEvent(screen.getByTestId("image-container"), "layout", layoutEvent)

    expect(screen.getByTestId("slide-image")).toBeOnTheScreen()
  })

  it("renders ArticleUnpublishedArtwork", async () => {
    await renderWithRelay({
      Article: () => article,
      ArticleSectionImageCollectionFigure: () => ({
        __typename: "ArticleUnpublishedArtwork",
      }),
      ArticleUnpublishedArtwork: () => ({ image }),
    })

    await fireEvent(screen.getByTestId("image-container"), "layout", layoutEvent)

    expect(screen.getByTestId("slide-image")).toBeOnTheScreen()
  })

  it("fills the slide when the image has no dimensions", async () => {
    await renderWithRelay({
      Article: () => article,
      ArticleSectionImageCollectionFigure: () => ({
        __typename: "ArticleImageSection",
      }),
      ArticleImageSection: () => ({ image: { width: null, height: null, aspectRatio: null } }),
    })

    await fireEvent(screen.getByTestId("image-container"), "layout", layoutEvent)

    expect(screen.getByTestId("slide-image")).toHaveStyle({ width: 10, height: 10 })
  })

  it("shows a placeholder when the artwork has no image", async () => {
    await renderWithRelay({
      Article: () => article,
      ArticleSectionImageCollectionFigure: () => ({
        __typename: "Artwork",
      }),
      Artwork: () => ({ image: null }),
    })

    expect(screen.getByTestId("image-placeholder")).toHaveStyle({ flexGrow: 1 })
    expect(screen.queryByTestId("slide-image")).not.toBeOnTheScreen()
  })
})

describe(getSlideImageSize, () => {
  const container = { width: 400, height: 600 }

  it("fits an image with dimensions into the slide", () => {
    expect(getSlideImageSize({ width: 800, height: 400 }, container)).toEqual({
      width: 400,
      height: 200,
    })
  })

  it("uses the aspect ratio when the image has no dimensions", () => {
    expect(getSlideImageSize({ width: null, height: null, aspectRatio: 2 }, container)).toEqual({
      width: 400,
      height: 200,
    })
  })

  it("fills the slide when the image has neither dimensions nor an aspect ratio", () => {
    expect(getSlideImageSize({ width: null, height: null, aspectRatio: null }, container)).toEqual(
      container
    )
    expect(getSlideImageSize({ width: 0, height: 0, aspectRatio: 0 }, container)).toEqual(
      container
    )
    expect(getSlideImageSize({ width: 1200, height: 0 }, container)).toEqual(container)
  })
})

const article = {
  sections: [
    { __typename: "ArticleSectionImageSet", figures: [{}] },
    { __typename: "ArticleSectionImageCollection", figures: [{}] },
  ],
}

const image = {
  width: 200,
  height: 200,
  aspectRatio: 1,
}

const layoutEvent = {
  nativeEvent: { layout: { width: 10, height: 10 } },
}
