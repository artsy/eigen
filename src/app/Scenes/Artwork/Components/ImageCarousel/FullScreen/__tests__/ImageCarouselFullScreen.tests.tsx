import { act, screen } from "@testing-library/react-native"
import { ImageCarouselFullScreen } from "app/Scenes/Artwork/Components/ImageCarousel/FullScreen/ImageCarouselFullScreen"
import {
  ImageCarouselContext,
  ImageCarouselImage,
  useNewImageCarouselContext,
} from "app/Scenes/Artwork/Components/ImageCarousel/ImageCarouselContext"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

describe("ImageCarouselFullScreen", () => {
  let context: ImageCarouselContext

  const Mock = () => {
    const value = useNewImageCarouselContext({
      images: [
        {
          internalID: "123",
          blurhash: "H4$#",
          height: 5,
          width: 5,
          url: "a",
          largeImageURL: "a",
          resized: {
            src: "a",
          },
          deepZoom: { image: { size: { width: 5, height: 5 } } as any },
        },
        {
          internalID: "1234",
          blurhash: "H4$#$",
          height: 5,
          width: 5,
          url: "b",
          largeImageURL: "b",
          resized: {
            src: "b",
          },
          deepZoom: { image: { size: { width: 5, height: 5 } } as any },
        },
      ] as ImageCarouselImage[],
    })
    context = value

    return (
      <ImageCarouselContext.Provider value={value}>
        <ImageCarouselFullScreen />
      </ImageCarouselContext.Provider>
    )
  }

  it("render only the current zoomable image as a perf optimisation", async () => {
    await renderWithWrappers(<Mock />)

    expect(screen.getAllByLabelText("Full Screen Image")).toHaveLength(1)
    expect(screen.getAllByLabelText("Full Screen Image Blank Box")).toHaveLength(1)
  })
  it("stays on the same picture when the width changes", async () => {
    const useScreenDimensionsSpy = jest.spyOn(
      jest.requireMock("app/utils/hooks"),
      "useScreenDimensions"
    )
    const setWindow = (width: number, height: number) =>
      useScreenDimensionsSpy.mockReturnValue({ width, height, safeAreaInsets: {} })
    const pictures = () => screen.container.queryAll((e) => !!e.props.getItemLayout)[0]

    setWindow(466, 678)
    await renderWithWrappers(<Mock />)
    expect(pictures()).toHaveProp("initialScrollIndex", 0)

    await act(() => context.dispatch({ type: "IMAGE_INDEX_CHANGED", nextImageIndex: 1 }))
    setWindow(951, 669)
    await act(() => context.dispatch({ type: "FULL_SCREEN_INITIAL_RENDER_COMPLETED" }))
    expect(pictures()).toHaveProp("initialScrollIndex", 1)

    useScreenDimensionsSpy.mockRestore()
  })
})
