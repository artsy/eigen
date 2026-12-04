import { fireEvent, screen } from "@testing-library/react-native"
import { SellInsightsBottomSheetTestsQuery } from "__generated__/SellInsightsBottomSheetTestsQuery.graphql"
import { SellInsightsBottomSheet } from "app/Scenes/Sell/Components/SellInsightsBottomSheet"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

describe("SellInsightsBottomSheet", () => {
  const onDismiss = jest.fn()

  const { renderWithRelay } = setupTestWrapper<SellInsightsBottomSheetTestsQuery>({
    Component: ({ artwork }) => (
      <SellInsightsBottomSheet artwork={artwork!} visible onDismiss={onDismiss} />
    ),
    query: graphql`
      query SellInsightsBottomSheetTestsQuery @relay_test_operation {
        artwork(id: "the-artwork") {
          ...SellInsightsBottomSheet_artwork
        }
      }
    `,
  })

  beforeEach(() => {
    onDismiss.mockClear()
  })

  it("shows the artist’s insights and the demand index", async () => {
    await renderWithRelay({
      Artwork: () => ({
        artistNames: "Theo Bardsley",
        marketPriceInsights: { demandRank: 0.62, demandRankDisplayText: "Active Demand" },
      }),
    })

    expect(screen.getByText("Insights")).toBeOnTheScreen()
    expect(screen.getByText(/Insights about/)).toBeOnTheScreen()
    expect(
      screen.getByText(/These insights combine your work’s price positioning/)
    ).toBeOnTheScreen()
    expect(screen.getByText("Price ranges of comparable works by Theo Bardsley")).toBeOnTheScreen()
    expect(screen.getByText("Demand Index")).toBeOnTheScreen()
    expect(screen.getByText(/based on the last 36 months of auction sale data/)).toBeOnTheScreen()
    expect(screen.getByText("6.2")).toBeOnTheScreen()
    expect(screen.getByText("Active Demand")).toBeOnTheScreen()
    expect(screen.getByText("0.0")).toBeOnTheScreen()
    expect(screen.getByText("10.0")).toBeOnTheScreen()
  })

  it("holds the place of the comparable price ranges", async () => {
    await renderWithRelay({ Artwork: () => ({ artistNames: "Theo Bardsley" }) })

    expect(screen.getByText("Price ranges of comparable works are coming soon.")).toBeOnTheScreen()
  })

  it("never rounds the demand index up to 10.0", async () => {
    await renderWithRelay({
      Artwork: () => ({
        marketPriceInsights: { demandRank: 0.999, demandRankDisplayText: "High Demand" },
      }),
    })

    expect(screen.getByText("9.9")).toBeOnTheScreen()
  })

  it("leaves out the demand index when the artist has none", async () => {
    await renderWithRelay({
      Artwork: () => ({ artistNames: "Theo Bardsley", marketPriceInsights: null }),
    })

    expect(screen.queryByText("Demand Index")).not.toBeOnTheScreen()
    expect(screen.getByText("Price ranges of comparable works by Theo Bardsley")).toBeOnTheScreen()
  })

  it("falls back to “this artist” without artist names", async () => {
    await renderWithRelay({ Artwork: () => ({ artistNames: null }) })

    expect(screen.getByText("Price ranges of comparable works by this artist")).toBeOnTheScreen()
  })

  it("dismisses from the close button", async () => {
    await renderWithRelay({ Artwork: () => ({ artistNames: "Theo Bardsley" }) })

    await fireEvent.press(screen.getByLabelText("Close insights"))

    expect(onDismiss).toHaveBeenCalled()
  })
})
