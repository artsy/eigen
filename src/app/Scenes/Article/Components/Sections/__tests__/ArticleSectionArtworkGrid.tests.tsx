import { fireEvent, screen } from "@testing-library/react-native"
import { ArticleSectionArtworkGridTestQuery } from "__generated__/ArticleSectionArtworkGridTestQuery.graphql"
import { ArticleSectionArtworkGrid } from "app/Scenes/Article/Components/Sections/ArticleSectionArtworkGrid"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { Dimensions } from "react-native"
import { graphql } from "react-relay"

const mockGenericGrid = jest.fn()

jest.mock("app/Components/ArtworkGrids/GenericGrid", () => {
  const ActualGenericGrid = jest.requireActual("app/Components/ArtworkGrids/GenericGrid").default

  return {
    __esModule: true,
    default: (props: any) => {
      mockGenericGrid(props)
      return <ActualGenericGrid {...props} />
    },
  }
})

describe("ArticleSectionArtworkGrid", () => {
  const { renderWithRelay } = setupTestWrapper<ArticleSectionArtworkGridTestQuery>({
    Component: ({ article }) => {
      return <ArticleSectionArtworkGrid article={article!} section={article!.sections[0]} />
    },
    query: graphql`
      query ArticleSectionArtworkGridTestQuery @relay_test_operation {
        article(id: "article-id") {
          ...ArticleSectionArtworkGrid_article
          sections {
            ... on ArticleSectionArtworkGrid {
              ...ArticleSectionArtworkGrid_section
            }
          }
        }
      }
    `,
  })

  it("renders the artworks", async () => {
    await renderWithRelay({
      Article: () => ({
        sections: [
          {
            __typename: "ArticleSectionArtworkGrid",
            columns: 3,
            artworksConnection: {
              edges: [{ node: { title: "First Artwork" } }, { node: { title: "Second Artwork" } }],
            },
          },
        ],
      }),
    })

    expect(screen.getByTestId("ArticleSectionArtworkGrid")).toBeOnTheScreen()
    expect(screen.getByTestId("artworkGridItem-First Artwork")).toBeOnTheScreen()
    expect(screen.getByTestId("artworkGridItem-Second Artwork")).toBeOnTheScreen()
  })

  describe("number of columns", () => {
    const initialWindow = Dimensions.get("window")

    const renderInWindow = async (width: number, columns: number) => {
      Dimensions.set({ window: { ...initialWindow, width } })

      await renderWithRelay({
        Article: () => ({
          sections: [
            {
              __typename: "ArticleSectionArtworkGrid",
              columns,
              artworksConnection: { edges: [{ node: { title: "First Artwork" } }] },
            },
          ],
        }),
      })
    }

    afterEach(async () => {
      await screen.unmount()
      Dimensions.set({ window: initialWindow })
    })

    it("is the number the article asks for in a wide window", async () => {
      await renderInWindow(951, 4)

      expect(mockGenericGrid).toHaveBeenLastCalledWith(expect.objectContaining({ numColumns: 4 }))
    })

    it("is at most two in a narrow window", async () => {
      await renderInWindow(466, 4)

      expect(mockGenericGrid).toHaveBeenLastCalledWith(expect.objectContaining({ numColumns: 2 }))
    })
  })

  it("tracks taps on artworks", async () => {
    await renderWithRelay({
      Article: () => ({
        internalID: "article-id",
        slug: "article-slug",
        sections: [
          {
            __typename: "ArticleSectionArtworkGrid",
            columns: 3,
            artworksConnection: {
              edges: [
                {
                  node: {
                    internalID: "artwork-id",
                    slug: "example-artwork",
                    title: "Example Artwork",
                    collectorSignals: null,
                  },
                },
              ],
            },
          },
        ],
      }),
    })

    await fireEvent.press(screen.getByTestId("artworkGridItem-Example Artwork"))

    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "tappedMainArtworkGrid",
        context_module: "artworkGrid",
        context_screen_owner_type: "article",
        context_screen_owner_id: "article-id",
        context_screen_owner_slug: "article-slug",
        destination_screen_owner_type: "artwork",
        destination_screen_owner_id: "artwork-id",
        destination_screen_owner_slug: "example-artwork",
        position: 0,
      })
    )
  })

  it("renders nothing when there are no artworks", async () => {
    await renderWithRelay({
      Article: () => ({
        sections: [
          {
            __typename: "ArticleSectionArtworkGrid",
            columns: 3,
            artworksConnection: { edges: [] },
          },
        ],
      }),
    })

    expect(screen.queryByTestId("ArticleSectionArtworkGrid")).not.toBeOnTheScreen()
  })
})
