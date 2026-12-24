import { fireEvent, screen, waitFor } from "@testing-library/react-native"
import { SellWorksSummaryTestsQuery } from "__generated__/SellWorksSummaryTestsQuery.graphql"
import { SellWorksSummary } from "app/Scenes/Sell/Components/SellWorksSummary"
import { ResaleSubmissionWithChannel } from "app/Scenes/Sell/utils/resaleSubmission"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { extractNodes } from "app/utils/extractNodes"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

const RESALE_SUBMISSIONS: Record<string, ResaleSubmissionWithChannel> = {
  "id-a2": {
    internalID: "s-1",
    state: "ACCEPTED",
    channel: "MARKETPLACE",
    recommendedPriceRange: null,
  },
  "id-b4": {
    internalID: "s-2",
    state: "ACCEPTED",
    channel: "AUCTION",
    recommendedPriceRange: null,
  },
}

describe("SellWorksSummary", () => {
  const onStartSelling = jest.fn()

  const { renderWithRelay } = setupTestWrapper<SellWorksSummaryTestsQuery>({
    Component: ({ me }) => (
      <SellWorksSummary
        works={extractNodes(me?.myCollectionConnection).map((artwork) => ({
          artwork,
          resaleSubmission: RESALE_SUBMISSIONS[artwork.internalID],
        }))}
        onStartSelling={onStartSelling}
      />
    ),
    query: graphql`
      query SellWorksSummaryTestsQuery @relay_test_operation {
        me {
          myCollectionConnection(first: 10) {
            edges {
              node {
                internalID
                ...SellWorkCard_artwork
              }
            }
          }
        }
      }
    `,
  })

  const collection = {
    Me: () => ({
      myCollectionConnection: {
        edges: [
          { node: { internalID: "id-a2", artistNames: "Listing Artist" } },
          { node: { internalID: "id-b4", artistNames: "Auction Artist" } },
        ],
      },
    }),
  }

  beforeEach(() => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMarketplaceChannel: true })
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it("gives each work the button for its sales channel", async () => {
    await renderWithRelay(collection)

    expect(screen.getByText("Listing Artist")).toBeOnTheScreen()
    expect(screen.getByText("Auction Artist")).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Start submission"))
    expect(onStartSelling).toHaveBeenCalledWith(
      expect.objectContaining({ resaleSubmission: expect.objectContaining({ internalID: "s-2" }) })
    )

    await fireEvent.press(screen.getByText("Start listing"))
    expect(onStartSelling).toHaveBeenCalledWith(
      expect.objectContaining({ resaleSubmission: expect.objectContaining({ internalID: "s-1" }) })
    )
  })

  it("explains the sales channels", async () => {
    await renderWithRelay(collection)

    expect(screen.getByText(/selected the most effective sales channels/)).toBeOnTheScreen()
    expect(screen.getByText("Why different sales channels?")).toBeOnTheScreen()

    await fireEvent.press(screen.getByLabelText("About sales channels"))
    expect(await screen.findByText("Sales channels")).toBeOnTheScreen()
    expect(screen.getByText("Marketplace")).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Got it"))
    await waitFor(() => expect(screen.queryByText("Sales channels")).not.toBeOnTheScreen())
  })

  it("only talks about auction and hides the channels explanation while Artsy Listing is off", async () => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMarketplaceChannel: false })
    await renderWithRelay(collection)

    expect(
      screen.getByText(
        "These works could be a fit for auction. Submit each one for a specialist to review."
      )
    ).toBeOnTheScreen()
    expect(screen.queryByText(/selected the most effective sales channels/)).not.toBeOnTheScreen()
    expect(screen.queryByText("Why different sales channels?")).not.toBeOnTheScreen()
    expect(screen.queryByLabelText("About sales channels")).not.toBeOnTheScreen()
  })
})
