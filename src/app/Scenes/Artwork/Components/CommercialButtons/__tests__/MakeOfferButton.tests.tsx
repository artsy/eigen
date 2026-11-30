import { ActionType } from "@artsy/cohesion"
import { fireEvent, screen } from "@testing-library/react-native"
import { MakeOfferButton_artwork$data } from "__generated__/MakeOfferButton_artwork.graphql"
import {
  MakeOfferButton,
  MakeOfferButtonProps,
} from "app/Scenes/Artwork/Components/CommercialButtons/MakeOfferButton"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { RelayProp } from "react-relay"
import { createMockEnvironment } from "relay-test-utils"

describe("MakeOfferButton", () => {
  const renderButton = async (props: Partial<MakeOfferButtonProps> = {}) => {
    const env = createMockEnvironment()

    await renderWithWrappers(
      <MakeOfferButton
        artwork={{ internalID: "artwork-id" } as MakeOfferButton_artwork$data}
        relay={{ environment: env } as unknown as RelayProp}
        editionSetID={null}
        {...props}
      />
    )

    return { env }
  }

  it("tracks the tap and creates an offer order", async () => {
    const { env } = await renderButton({ onOrderStart: () => true })

    await fireEvent.press(screen.getByText("Make an Offer"))

    expect(mockTrackEvent).toHaveBeenCalledWith(
      expect.objectContaining({ action: ActionType.tappedMakeOffer })
    )
    expect(env.mock.getAllOperations()).toHaveLength(1)
  })

  it("doesn't track the tap or create an order when another order is pending", async () => {
    const { env } = await renderButton({ onOrderStart: () => false })

    await fireEvent.press(screen.getByText("Make an Offer"))

    expect(mockTrackEvent).not.toHaveBeenCalledWith(
      expect.objectContaining({ action: ActionType.tappedMakeOffer })
    )
    expect(env.mock.getAllOperations()).toHaveLength(0)
  })
})
