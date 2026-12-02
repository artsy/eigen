import { ActionType } from "@artsy/cohesion"
import { fireEvent, screen } from "@testing-library/react-native"
import { BuyNowButton_Test_Query } from "__generated__/BuyNowButton_Test_Query.graphql"
import {
  BuyNowButton,
  BuyNowButtonProps,
} from "app/Scenes/Artwork/Components/CommercialButtons/BuyNowButton"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

describe("BuyNowButton", () => {
  let buttonProps: Partial<BuyNowButtonProps> = {}

  const { renderWithRelay } = setupTestWrapper<BuyNowButton_Test_Query>({
    Component: (props) => (
      <BuyNowButton artwork={props.artwork} editionSetID={null} {...buttonProps} />
    ),
    query: graphql`
      query BuyNowButton_Test_Query {
        artwork(id: "artworkID") @required(action: NONE) {
          ...BuyNowButton_artwork
        }
      }
    `,
  })

  beforeEach(() => {
    buttonProps = {}
  })

  it("tracks the tap and creates an order", async () => {
    buttonProps = { onOrderStart: () => true }
    const { env } = await renderWithRelay({ Artwork: () => ({ saleMessage: null }) })

    await fireEvent.press(screen.getByText("Purchase"))

    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: ActionType.tappedBuyNow })
    )
    expect(env.mock.getMostRecentOperation().request.node.operation.name).toBe(
      "useCreateOrderMutation"
    )
  })

  it("doesn't track the tap or create an order when another order is pending", async () => {
    buttonProps = { onOrderStart: () => false }
    const { env } = await renderWithRelay({ Artwork: () => ({ saleMessage: null }) })

    await fireEvent.press(screen.getByText("Purchase"))

    expect(mockTrackEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ action: ActionType.tappedBuyNow })
    )
    expect(env.mock.getAllOperations()).toHaveLength(0)
  })
})
