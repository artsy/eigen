import { fireEvent, screen, waitFor } from "@testing-library/react-native"
import { SellPriceSectionTestsQuery } from "__generated__/SellPriceSectionTestsQuery.graphql"
import { SellPriceSection } from "app/Scenes/Sell/Components/SellPriceSection"
import {
  SellConditionStore,
  SellConditionStoreModel,
  sellConditionStoreModel,
} from "app/Scenes/Sell/State/SellConditionStore"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

// gorhom unmounts a sheet's content when it closes, but the global mock keeps it mounted
jest.mock("app/Components/BottomSheet/AutomountedBottomSheetModal", () => {
  const { createElement } = jest.requireActual("react")
  const { AutomountedBottomSheetModal } = jest.requireActual(
    "app/Components/BottomSheet/AutomountedBottomSheetModal"
  )
  return {
    AutomountedBottomSheetModal: (props: { visible: boolean }) =>
      props.visible ? createElement(AutomountedBottomSheetModal, props) : null,
  }
})

interface TestPriceSectionProps {
  rating?: SellConditionStoreModel["rating"]
  recommendedPriceRange?: string | null
}

const { renderWithRelay } = setupTestWrapper<SellPriceSectionTestsQuery, TestPriceSectionProps>({
  Component: ({ artwork, rating = "FAIR", recommendedPriceRange = "US$2,800–3,600" }) => (
    <SellConditionStore.Provider runtimeModel={{ ...sellConditionStoreModel, rating }}>
      <SellPriceSection artwork={artwork!} recommendedPriceRange={recommendedPriceRange} />
    </SellConditionStore.Provider>
  ),
  query: graphql`
    query SellPriceSectionTestsQuery @relay_test_operation {
      artwork(id: "the-artwork") {
        ...SellPriceSection_artwork
      }
    }
  `,
})

const renderPriceSection = (props: TestPriceSectionProps = {}) =>
  renderWithRelay(
    {
      Artwork: () => ({
        artistNames: "Theo Bardsley",
        marketPriceInsights: { demandRank: 0.62, demandRankDisplayText: "Active Demand" },
      }),
    },
    props
  )

describe("SellPriceSection", () => {
  it("shows the recommended range for the artwork", async () => {
    await renderPriceSection()

    expect(screen.getByText("US$2,800–3,600")).toBeOnTheScreen()
    expect(screen.getByText("Based on comparable sales by Theo Bardsley")).toBeOnTheScreen()
    expect(screen.getByText(/This range reflects recent sales of similar works/)).toBeOnTheScreen()
  })

  it("hides the recommendation and the insights link without a range", async () => {
    await renderPriceSection({ recommendedPriceRange: null })

    expect(screen.queryByText("Recommended price range")).not.toBeOnTheScreen()
    expect(screen.queryByText(/Based on comparable sales/)).not.toBeOnTheScreen()
    expect(screen.queryByText("See more Insights >")).not.toBeOnTheScreen()
    expect(screen.getByLabelText("Asking price")).toBeOnTheScreen()
  })

  it("formats the asking price and updates the payout", async () => {
    await renderPriceSection()

    await fireEvent.changeText(screen.getByLabelText("Asking price"), "03,200")

    expect(screen.getByLabelText("Asking price")).toHaveDisplayValue("3,200")
    expect(screen.getByText("−US$480")).toBeOnTheScreen()
    expect(screen.getByText("US$2,720")).toBeOnTheScreen()
  })

  it("drops the cents from a pasted price", async () => {
    await renderPriceSection()

    await fireEvent.changeText(screen.getByLabelText("Asking price"), "3,200.50")

    expect(screen.getByLabelText("Asking price")).toHaveDisplayValue("3,200")
  })

  it("keeps the price under a billion dollars", async () => {
    await renderPriceSection()

    expect(screen.getByLabelText("Asking price")).toHaveProp("maxLength", "999,999,999".length)
  })

  it("locks the price until a condition is picked, and says why", async () => {
    await renderPriceSection({ rating: null })

    expect(screen.getByLabelText("Asking price")).toHaveProp("editable", false)
    expect(screen.getByText("Pick a condition to set your price.")).toBeOnTheScreen()
  })

  it("opens the insights for the work’s artist", async () => {
    await renderPriceSection()
    expect(screen.queryByText(/These insights combine/)).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByText("See more Insights >"))

    expect(await screen.findByText(/These insights combine/)).toBeOnTheScreen()
    expect(screen.getByText("Active Demand")).toBeOnTheScreen()

    await fireEvent.press(screen.getByLabelText("Close insights"))
    await waitFor(() => expect(screen.queryByText(/These insights combine/)).not.toBeOnTheScreen())
  })

  it("explains Artsy’s fee", async () => {
    await renderPriceSection()

    await fireEvent.press(screen.getByLabelText("About Artsy’s fee"))
    expect(await screen.findByText(/flat 15% fee/)).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Got it"))
    await waitFor(() => expect(screen.queryByText(/flat 15% fee/)).not.toBeOnTheScreen())
  })
})
