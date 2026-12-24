import { fireEvent, screen } from "@testing-library/react-native"
import { ImageCarouselCloseButton } from "app/Scenes/Artwork/Components/ImageCarousel/FullScreen/ImageCarouselCloseButton"
import {
  ImageCarouselContext,
  useNewImageCarouselContext,
} from "app/Scenes/Artwork/Components/ImageCarousel/ImageCarouselContext"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

describe("ImageCarouselCloseButton", () => {
  const onClose = jest.fn()
  const useScreenDimensionsSpy = jest.spyOn(
    jest.requireMock("app/utils/hooks"),
    "useScreenDimensions"
  )

  const CloseButton = () => (
    <ImageCarouselContext.Provider value={useNewImageCarouselContext({ images: [] })}>
      <ImageCarouselCloseButton onClose={onClose} />
    </ImageCarouselContext.Provider>
  )

  const renderWithTopInset = async (top: number) => {
    useScreenDimensionsSpy.mockReturnValue({
      width: 400,
      height: 800,
      safeAreaInsets: { top, left: 0, right: 0, bottom: 0 },
    })
    await renderWithWrappers(<CloseButton />)
  }

  afterAll(() => useScreenDimensionsSpy.mockRestore())

  it.each([20, 62])("sits right below a status bar of %i points", async (top) => {
    await renderWithTopInset(top)

    expect(screen.getByTestId("close-button-area")).toHaveStyle({ paddingTop: 2, paddingLeft: 12 })
  })

  it("keeps away from the corner of a window without a status bar", async () => {
    await renderWithTopInset(0)

    expect(screen.getByTestId("close-button-area")).toHaveStyle({ paddingTop: 20, paddingLeft: 20 })
  })

  it("calls onClose when pressed", async () => {
    await renderWithTopInset(0)
    await fireEvent.press(screen.getByLabelText("Close"))

    expect(onClose).toHaveBeenCalled()
  })
})
