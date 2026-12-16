import { screen } from "@testing-library/react-native"
import { AutosuggestResult } from "app/Components/AutosuggestResults/AutosuggestResults"
import { ArtistSearchResult } from "app/Scenes/MyCollection/Screens/ArtworkForm/Components/ArtistSearchResult"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

// The real Avatar passes `src` through Gemini to FastImage, so swap in RN's Image to assert on it.
jest.mock("@artsy/palette-mobile", () => {
  const { Image } = require("react-native")
  return {
    ...jest.requireActual("@artsy/palette-mobile"),
    Avatar: ({ src }: { src?: string }) => <Image testID="avatar" source={{ uri: src }} />,
  }
})

describe("ArtistSearchResult", () => {
  const result = {
    imageUrl: "https://example.com/artist-image.jpg",
    displayLabel: "Banksy",
    formattedNationalityAndBirthday: "An Artist",
  }

  it("renders correct components", async () => {
    await renderWithWrappers(<ArtistSearchResult result={result as AutosuggestResult} />)
    expect(await screen.findByText("Banksy")).toBeTruthy()
    expect(await screen.findByText("An Artist")).toBeTruthy()
  })

  it("shows the cover artwork image, like the artist row in the search results", async () => {
    const resultWithCoverArtwork = {
      ...result,
      coverArtwork: { imageUrl: "https://example.com/cover-artwork.jpg" },
    }

    await renderWithWrappers(
      <ArtistSearchResult result={resultWithCoverArtwork as AutosuggestResult} />
    )

    expect(screen.getByTestId("avatar")).toHaveProp("source", {
      uri: "https://example.com/cover-artwork.jpg",
    })
  })

  it("falls back to the artist image when there is no cover artwork", async () => {
    await renderWithWrappers(<ArtistSearchResult result={result as AutosuggestResult} />)

    expect(screen.getByTestId("avatar")).toHaveProp("source", {
      uri: "https://example.com/artist-image.jpg",
    })
  })
})
