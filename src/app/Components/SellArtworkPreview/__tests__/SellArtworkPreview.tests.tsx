import { Text } from "@artsy/palette-mobile"
import { screen } from "@testing-library/react-native"
import { SellArtworkPreview } from "app/Components/SellArtworkPreview/SellArtworkPreview"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

const defaultProps = {
  imageURL: "https://example.com/work.jpg",
  thumbnailSize: 80,
  artistNames: "Amoako Boafo",
  title: "Clasped Hands",
  date: "2026",
  channel: "MARKETPLACE",
}

describe("SellArtworkPreview", () => {
  it("shows the artist, the title with its date and the channel", async () => {
    await renderWithWrappers(<SellArtworkPreview {...defaultProps} />)

    expect(screen.getByText("Amoako Boafo")).toBeOnTheScreen()
    expect(screen.getByText("Clasped Hands, 2026")).toBeOnTheScreen()
    expect(screen.getByText("Artsy Listing")).toBeOnTheScreen()
  })

  it("leaves out the date when the work has none", async () => {
    await renderWithWrappers(<SellArtworkPreview {...defaultProps} date={null} />)

    expect(screen.getByText("Clasped Hands")).toBeOnTheScreen()
  })

  it("shows a string status as a line of text", async () => {
    await renderWithWrappers(
      <SellArtworkPreview {...defaultProps} status="Estimated Value: US$3,000" />
    )

    expect(screen.getByText("Estimated Value: US$3,000")).toBeOnTheScreen()
  })

  it("shows a status element as given", async () => {
    await renderWithWrappers(
      <SellArtworkPreview {...defaultProps} status={<Text testID="custom-status">Live</Text>} />
    )

    expect(screen.getByTestId("custom-status")).toBeOnTheScreen()
  })

  it("puts the channel after the status", async () => {
    await renderWithWrappers(<SellArtworkPreview {...defaultProps} status="In review" />)

    const tree = JSON.stringify(screen.toJSON())
    expect(tree.indexOf("Artsy Listing")).toBeGreaterThan(tree.indexOf("In review"))
  })

  it("puts the channel above the artist with channelAbove", async () => {
    await renderWithWrappers(
      <SellArtworkPreview {...defaultProps} status="In review" channelAbove />
    )

    const tree = JSON.stringify(screen.toJSON())
    expect(tree.indexOf("Artsy Listing")).toBeLessThan(tree.indexOf("Amoako Boafo"))
    expect(screen.getAllByText("Artsy Listing")).toHaveLength(1)
  })

  it("leaves out the channel when it is unknown", async () => {
    await renderWithWrappers(<SellArtworkPreview {...defaultProps} channel={null} />)

    expect(screen.queryByText("Artsy Listing")).not.toBeOnTheScreen()
    expect(screen.queryByText("Artnet Auction")).not.toBeOnTheScreen()
  })

  it("shows the Artnet Auction channel", async () => {
    await renderWithWrappers(<SellArtworkPreview {...defaultProps} channel="AUCTION" />)

    expect(screen.getByText("Artnet Auction")).toBeOnTheScreen()
  })

  it("renders without an image", async () => {
    await renderWithWrappers(<SellArtworkPreview {...defaultProps} imageURL={null} />)

    expect(screen.getByText("Amoako Boafo")).toBeOnTheScreen()
  })
})
