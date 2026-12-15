import { fireEvent, screen } from "@testing-library/react-native"
import { ArticleSlideShowTestQuery } from "__generated__/ArticleSlideShowTestQuery.graphql"
import { ArticleSlideShow } from "app/Scenes/ArticleSlideShow/Components/ArticleSlideShow"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

describe("ArticleSlideShow", () => {
  let coverId = "image-1"

  const { renderWithRelay } = setupTestWrapper<ArticleSlideShowTestQuery>({
    Component: ({ article }) => <ArticleSlideShow article={article!} coverId={coverId} />,
    query: graphql`
      query ArticleSlideShowTestQuery @relay_test_operation {
        article(id: "article-id") {
          ...ArticleSlideShow_article
        }
      }
    `,
  })

  const layoutList = async () => {
    await fireEvent(screen.getByTestId("slideshow-list-container"), "layout", {
      nativeEvent: { layout: { width: 400, height: 600 } },
    })
  }

  afterEach(() => {
    coverId = "image-1"
  })

  it("renders", async () => {
    await renderWithRelay({ Article: () => article })
    await layoutList()

    expect(screen.getByLabelText("Image and description rail")).toBeOnTheScreen()
    expect(screen.queryByText("Test Title")).not.toBeOnTheScreen()
  })

  it("shows the title for a given slide with a title", async () => {
    coverId = "image-2"
    await renderWithRelay({ Article: () => article })

    expect(screen.getByText("Test Title")).toBeOnTheScreen()
  })

  it("gives every slide the size of the list", async () => {
    await renderWithRelay({ Article: () => article })
    await layoutList()

    const slides = screen.getAllByTestId("slideshow-slide")
    expect(slides.length).toBeGreaterThan(0)
    slides.forEach((slide) => {
      expect(slide).toHaveStyle({ height: 600 })
      expect(slide).not.toHaveStyle({ flex: 1 })
    })
  })

  it("starts at the first slide when the cover isn't in the slideshow", async () => {
    coverId = "unknown-image"
    await renderWithRelay({
      Article: () => ({
        sections: [{ ...article.sections[1], title: "First Title" }, article.sections[0]],
      }),
    })
    await layoutList()

    expect(screen.getByText("First Title")).toBeOnTheScreen()
    expect(screen.getByText("1 of 2")).toBeOnTheScreen()
  })
})

const article = {
  sections: [
    { __typename: "ArticleSectionImageSet", figures: [{ __typename: "Artwork", id: "image-1" }] },
    {
      __typename: "ArticleSectionImageSet",
      title: "Test Title",
      figures: [{ __typename: "Artwork", id: "image-2" }],
    },
  ],
}
