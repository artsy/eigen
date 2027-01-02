import { NAVBAR_HEIGHT } from "@artsy/palette-mobile"
import { screen } from "@testing-library/react-native"
import { MasonryArtworkGridItemTestsQuery } from "__generated__/MasonryArtworkGridItemTestsQuery.graphql"
import { MasonryArtworkGridItem } from "app/Components/ArtworkGrids/MasonryArtworkGridItem"
import { BOTTOM_TABS_HEIGHT } from "app/Navigation/AuthenticatedRoutes/tabsConstants"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { PixelRatio } from "react-native"
import { graphql } from "react-relay"

describe("MasonryArtworkGridItem", () => {
  const { renderWithRelay } = setupTestWrapper<
    MasonryArtworkGridItemTestsQuery,
    { numColumns: number; fitToFrame?: boolean }
  >({
    Component: ({ artwork, ...props }) => (
      <MasonryArtworkGridItem item={artwork!} index={0} width={500} {...props} />
    ),
    query: graphql`
      query MasonryArtworkGridItemTestsQuery @relay_test_operation {
        artwork(id: "the-artwork") {
          id
          slug
          image(includeAll: false) {
            aspectRatio
          }
          ...ArtworkGridItem_artwork
        }
      }
    `,
  })

  const useScreenDimensionsSpy = jest.spyOn(
    jest.requireMock("app/utils/hooks"),
    "useScreenDimensions"
  )

  const setWindow = (width: number, height: number) => {
    useScreenDimensionsSpy.mockReturnValue({ width, height, safeAreaInsets: { top: 0, bottom: 0 } })
  }

  beforeEach(() => {
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(1)
  })

  afterAll(() => {
    useScreenDimensionsSpy.mockRestore()
  })

  const setUp = async (aspectRatio: number, numColumns: number, fitToFrame?: boolean) => {
    await renderWithRelay(
      { Artwork: () => ({ image: { aspectRatio, url: "https://example.com/artwork.jpg" } }) },
      { numColumns, fitToFrame }
    )

    return screen.container.queryAll((element) => element.type === "FastImageView")[0].parent
  }

  it("keeps a tall artwork whole and in sight with its text when it has the row for itself", async () => {
    setWindow(500, 669)
    const maxHeight = 669 - NAVBAR_HEIGHT - BOTTOM_TABS_HEIGHT - 160

    const picture = await setUp(0.5, 1)

    expect(picture).toHaveStyle({ width: maxHeight * 0.5, height: maxHeight })
    // The frame around it has the full width
    expect(picture?.parent?.parent).toHaveStyle({ minWidth: 500, alignItems: "center" })
  })

  it("gives the full width to an artwork that fits", async () => {
    setWindow(500, 669)

    expect(await setUp(2, 1)).toHaveStyle({ width: 500, height: 250 })
  })

  it("leaves the height as it is when there are more columns", async () => {
    setWindow(500, 669)
    const width = 500 / 2 - 20 - 10

    expect(await setUp(0.4, 2)).toHaveStyle({ width, height: width / 0.4 })
  })

  it("keeps the height of the frames in a grid that has them", async () => {
    setWindow(500, 669)

    expect(await setUp(0.4, 2, true)).toHaveStyle({ width: 280 * 0.4, height: 280 })
  })
})
