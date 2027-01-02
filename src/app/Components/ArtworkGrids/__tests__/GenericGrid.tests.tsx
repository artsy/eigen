import { ContextModule, OwnerType, ScreenOwnerType } from "@artsy/cohesion"
import { screen } from "@testing-library/react-native"
import { GenericGridTestsQuery } from "__generated__/GenericGridTestsQuery.graphql"
import { GenericGrid } from "app/Components/ArtworkGrids/GenericGrid"
import { extractNodes } from "app/utils/extractNodes"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

const mockMasonryInfiniteScrollArtworkGrid = jest.fn()

jest.mock("app/Components/ArtworkGrids/MasonryInfiniteScrollArtworkGrid", () => {
  const actual = jest.requireActual("app/Components/ArtworkGrids/MasonryInfiniteScrollArtworkGrid")

  return {
    ...actual,
    MasonryInfiniteScrollArtworkGrid: (props: any) => {
      mockMasonryInfiniteScrollArtworkGrid(props)
      return <actual.MasonryInfiniteScrollArtworkGrid {...props} />
    },
  }
})

const mockMasonryArtworkGridItem = jest.fn()

jest.mock("app/Components/ArtworkGrids/MasonryArtworkGridItem", () => {
  const actual = jest.requireActual("app/Components/ArtworkGrids/MasonryArtworkGridItem")

  return {
    ...actual,
    MasonryArtworkGridItem: (props: any) => {
      mockMasonryArtworkGridItem(props)
      return <actual.MasonryArtworkGridItem {...props} />
    },
  }
})

describe("GenericGrid", () => {
  const { renderWithRelay } = setupTestWrapper<
    GenericGridTestsQuery,
    {
      contextModule?: ContextModule
      contextScreenOwnerType?: ScreenOwnerType
      isLoading?: boolean
      width?: number
    }
  >({
    Component: ({ viewer, contextModule, contextScreenOwnerType, isLoading, width }) => {
      const artworks = extractNodes(viewer?.artworksConnection)
      return (
        <GenericGrid
          artworks={artworks}
          contextModule={contextModule}
          contextScreenOwnerType={contextScreenOwnerType}
          isLoading={isLoading}
          width={width}
        />
      )
    },
    query: graphql`
      query GenericGridTestsQuery @relay_test_operation {
        viewer {
          artworksConnection(first: 3) {
            edges {
              node {
                ...GenericGrid_artworks
              }
            }
          }
        }
      }
    `,
  })

  beforeEach(() => {
    mockMasonryInfiniteScrollArtworkGrid.mockClear()
    mockMasonryArtworkGridItem.mockClear()
  })

  it("renders without throwing an error", async () => {
    await renderWithRelay({
      Artwork: () => ({
        id: "artwork-long-title",
        slug: "long-title",
        title: "DO WOMEN STILL HAVE TO BE NAKED TO GET INTO THE MET. MUSEUM",
        date: "2012",
        image: {
          aspectRatio: 2.18,
          blurhash: "test-blurhash",
        },
      }),
    })

    expect(screen.getByLabelText("Artworks Content View")).toBeOnTheScreen()
    expect(
      screen.getByTestId(
        "artworkGridItem-DO WOMEN STILL HAVE TO BE NAKED TO GET INTO THE MET. MUSEUM"
      )
    ).toBeOnTheScreen()
  })

  it("renders spinner when loading", async () => {
    await renderWithRelay(
      {
        Artwork: () => ({
          id: "artwork-1",
          slug: "test-artwork",
          image: {
            aspectRatio: 1.5,
          },
        }),
      },
      { isLoading: true }
    )

    expect(screen.getByTestId("spinner")).toBeOnTheScreen()
  })

  it("has three columns in a window that is wide enough for them", async () => {
    await renderWithRelay()

    expect(mockMasonryArtworkGridItem).toHaveBeenCalledWith(
      expect.objectContaining({ numColumns: 3 })
    )
  })

  it("counts its columns from the room it has when that is less than the window", async () => {
    await renderWithRelay({}, { width: 475 })

    expect(mockMasonryArtworkGridItem).toHaveBeenCalledWith(
      expect.objectContaining({ numColumns: 2, width: 475 })
    )
  })

  it("passes analytics context through to the masonry grid", async () => {
    await renderWithRelay(
      {
        Artwork: () => ({
          id: "artwork-1",
          slug: "test-artwork",
          image: {
            aspectRatio: 1.5,
          },
        }),
      },
      {
        contextModule: ContextModule.newWorksForYouRail,
        contextScreenOwnerType: OwnerType.home,
      }
    )

    expect(mockMasonryInfiniteScrollArtworkGrid).toHaveBeenCalledWith(
      expect.objectContaining({
        contextModule: ContextModule.newWorksForYouRail,
        contextScreenOwnerType: OwnerType.home,
      })
    )
  })
})
