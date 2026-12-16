import { fireEvent, screen } from "@testing-library/react-native"
import { SelectMaxBidTestsQuery } from "__generated__/SelectMaxBidTestsQuery.graphql"
import { BidFlowContextProvider } from "app/Components/Bidding/Context/BidFlowContextProvider"
import { SelectMaxBid, SelectMaxBidQueryRenderer } from "app/Components/Bidding/Screens/SelectMaxBid"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

const MOCK_BOTTOM_INSET = 34

jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context/jest/mock").default,
  useSafeAreaInsets: () => ({ top: 0, left: 0, right: 0, bottom: MOCK_BOTTOM_INSET }),
}))

describe("SelectMaxBid", () => {
  const mockNavigator = { navigate: jest.fn() }

  const { renderWithRelay } = setupTestWrapper<SelectMaxBidTestsQuery>({
    Component: ({ me, saleArtwork }) => (
      <BidFlowContextProvider>
        <SelectMaxBid
          me={me!}
          saleArtwork={saleArtwork!}
          navigation={mockNavigator as any}
          route={null!}
        />
      </BidFlowContextProvider>
    ),
    query: graphql`
      query SelectMaxBidTestsQuery @relay_test_operation {
        saleArtwork(id: "wow") {
          ...SelectMaxBid_saleArtwork
        }
        me {
          ...SelectMaxBid_me
        }
      }
    `,
  })

  it("can update the max bid", async () => {
    await renderWithRelay({
      SaleArtwork: () => ({
        increments: [
          { display: "£100", cents: 10000 },
          { display: "£200", cents: 20000 },
          { display: "£300", cents: 30000 },
        ],
      }),
    })

    expect(screen.getByText("£100")).toBeOnTheScreen()

    expect(screen.queryByTestId("modal-max-bid")).not.toBeVisible()

    // open the modal
    await fireEvent.press(screen.getByTestId("max-bid"))

    await screen.findByTestId("modal-max-bid")

    // expect(screen.getByText("£100")).toBeOnTheScreen()
    expect(screen.getByText("£200")).toBeOnTheScreen()
    expect(screen.getByText("£300")).toBeOnTheScreen()

    // select a new max bid
    await fireEvent.press(screen.getByText("£200"))

    expect(screen.queryByTestId("modal-max-bid")).not.toBeVisible()

    expect(screen.queryByText("£100")).not.toBeOnTheScreen()
    expect(screen.getByText("£200")).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Next"))

    expect(mockNavigator.navigate).toHaveBeenCalledWith("ConfirmBid", {
      refreshSaleArtwork: expect.any(Function),
      me: expect.any(Object),
      saleArtwork: expect.objectContaining({
        increments: [
          { cents: 10000, display: "£100" },
          { cents: 20000, display: "£200" },
          { cents: 30000, display: "£300" },
        ],
      }),
    })
  })

  it("applies bottom safe-area inset to the button container", async () => {
    await renderWithRelay({
      SaleArtwork: () => ({
        increments: [{ display: "£100", cents: 10000 }],
      }),
    })

    const container = screen.getByTestId("select-max-bid-container")
    expect(container).toHaveStyle({ paddingBottom: MOCK_BOTTOM_INSET })
  })
})

describe("SelectMaxBidQueryRenderer", () => {
  const { renderWithRelay } = setupTestWrapper({
    Component: () => (
      <BidFlowContextProvider>
        <SelectMaxBidQueryRenderer
          navigation={{ navigate: jest.fn() } as any}
          route={{ params: { artworkID: "artwork", saleID: "sale" } } as any}
        />
      </BidFlowContextProvider>
    ),
  })

  it("shows a dismissable message instead of a blank screen when the lot has no sale artwork", async () => {
    await renderWithRelay({
      Artwork: () => ({ saleArtwork: null }),
    })

    expect(await screen.findByText("Place a max bid")).toBeOnTheScreen()
    expect(screen.getByText("Bidding on this lot isn’t available right now.")).toBeOnTheScreen()
  })
})
