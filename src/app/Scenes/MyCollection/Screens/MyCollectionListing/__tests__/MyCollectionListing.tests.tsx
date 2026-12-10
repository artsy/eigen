import { act, fireEvent, screen, waitFor } from "@testing-library/react-native"
import { MyCollectionListing_resaleSubmission$data } from "__generated__/MyCollectionListing_resaleSubmission.graphql"
import { MyCollectionListingQueryRenderer } from "app/Scenes/MyCollection/Screens/MyCollectionListing/MyCollectionListing"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { goBack, navigate } from "app/system/navigation/navigate"
import { getMockRelayEnvironment } from "app/system/relay/defaultEnvironment"
import {
  MY_COLLECTION_REFRESH_KEY,
  RefreshEvents,
  refreshMyCollection,
} from "app/utils/refreshHelpers"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { MockPayloadGenerator } from "relay-test-utils"

const mockShowToast = jest.fn()
jest.mock("app/Components/Toast/toastHook", () => ({
  useToast: () => ({ show: mockShowToast }),
}))

jest.mock("app/utils/refreshHelpers", () => ({
  ...jest.requireActual("app/utils/refreshHelpers"),
  refreshMyCollection: jest.fn(),
}))

type ResaleSubmission = Omit<MyCollectionListing_resaleSubmission$data, " $fragmentType">

const resaleSubmission = (overrides: Partial<ResaleSubmission> = {}): ResaleSubmission => ({
  internalID: "submission-1",
  isCancelable: false,
  isEditable: false,
  missingRequirements: [],
  state: "LISTED",
  statusMessage: "Submitted",
  rejectionReasons: [],
  channel: "MARKETPLACE",
  priceListed: { display: "US$5,000", major: 5000 },
  condition: { displayText: "Excellent" },
  conditionPhotos: [
    { internalID: "photo-1", url: "https://example.com/1.jpg" },
    { internalID: "photo-2", url: "https://example.com/2.jpg" },
  ],
  courierHandoff: "COURIER_PICKUP",
  phoneNumber: null,
  submittedArtwork: {
    artistNames: "Pablo Picasso",
    title: "Guernica",
    date: "1937",
    image: null,
  },
  userAddress: {
    addressLine1: "3611 Drive Way",
    addressLine2: null,
    city: "Sag Harbor",
    region: "NY",
    postalCode: "11963",
    country: "US",
  },
  ...overrides,
})

const IN_PROGRESS: Partial<ResaleSubmission> = {
  state: "ACCEPTED",
  isCancelable: true,
  isEditable: true,
}

const IN_REVIEW: Partial<ResaleSubmission> = {
  state: "AUCTION_REVIEW",
  channel: "AUCTION",
  priceListed: null,
  courierHandoff: null,
  phoneNumber: { countryCode: "1", display: "+1 212-555-4471" },
}

describe("MyCollectionListing", () => {
  const { renderWithRelay } = setupTestWrapper({
    Component: () => <MyCollectionListingQueryRenderer resaleSubmissionID="submission-1" />,
  })

  const render = (overrides: Partial<ResaleSubmission> = {}) =>
    renderWithRelay({
      Me: () => ({ name: "Lorik Ibrahimi", resaleSubmission: resaleSubmission(overrides) }),
    })

  beforeEach(() => {
    jest.clearAllMocks()
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMyCollectionArtwork: true })
  })

  it("shows a live listing with its heading, price and answers", async () => {
    await render()

    expect(await screen.findByText("Artsy Listing")).toBeOnTheScreen()
    expect(screen.getByText("Pablo Picasso")).toBeOnTheScreen()
    expect(screen.getByText("Guernica, 1937")).toBeOnTheScreen()
    expect(screen.getByText("US$5,000")).toBeOnTheScreen()
    expect(screen.getByText("You’ll receive US$4,250 after Artsy’s fee")).toBeOnTheScreen()
    expect(screen.getByText("Live on Artsy")).toBeOnTheScreen()
    expect(
      screen.getByText("Buyers can buy at your asking price or make an offer.")
    ).toBeOnTheScreen()
    expect(screen.queryByText("Submitted")).not.toBeOnTheScreen()
    expect(screen.getByText("Artsy shipping · courier collection")).toBeOnTheScreen()
    expect(screen.getByText("3611 Drive Way, Sag Harbor, NY 11963, US")).toBeOnTheScreen()
    expect(screen.getByText("Excellent · 2 photos")).toBeOnTheScreen()
    expect(screen.getByText("View listing")).toBeOnTheScreen()
    expect(screen.queryByText("Continue listing")).not.toBeOnTheScreen()
    expect(screen.queryByText("Edit")).not.toBeOnTheScreen()
    expect(screen.queryByTestId("remove-listing-button")).not.toBeOnTheScreen()
  })

  it("shows a rejected submission with its status and no actions", async () => {
    await render({ state: "REJECTED", statusMessage: "Previously rejected", channel: null })

    expect(await screen.findByText("Previously rejected")).toBeOnTheScreen()
    expect(screen.queryByText("Edit")).not.toBeOnTheScreen()
    expect(screen.queryByText("View listing")).not.toBeOnTheScreen()
    expect(screen.queryByText("Continue listing")).not.toBeOnTheScreen()
    expect(screen.queryByTestId("remove-listing-button")).not.toBeOnTheScreen()
  })

  it("shows Metaphysics’ status message for an in-progress listing, without a heading", async () => {
    await render({ ...IN_PROGRESS, statusMessage: "In progress" })

    expect(await screen.findByText("In progress")).toBeOnTheScreen()
    expect(screen.queryByText("Live on Artsy")).not.toBeOnTheScreen()
  })

  describe("rejection reasons", () => {
    const REJECTED: Partial<ResaleSubmission> = {
      state: "REJECTED",
      statusMessage: "Previously rejected",
      channel: null,
      rejectionReasons: ["OUTSIDE_US", "SIZE_NOT_SUPPORTED"],
    }

    it("shows them with the dev toggle on", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({ DTShowResaleRejectionReasons: true })
      await render(REJECTED)

      expect(await screen.findByTestId("rejection-reasons")).toBeOnTheScreen()
      expect(screen.getByText("OUTSIDE_US")).toBeOnTheScreen()
      expect(screen.getByText("SIZE_NOT_SUPPORTED")).toBeOnTheScreen()
    })

    it("hides them with the dev toggle off", async () => {
      await render(REJECTED)

      expect(await screen.findByText("Previously rejected")).toBeOnTheScreen()
      expect(screen.queryByTestId("rejection-reasons")).not.toBeOnTheScreen()
    })
  })

  it("shows Progress as not yet implemented on a live listing", async () => {
    await render()

    expect(await screen.findByText("Progress")).toBeOnTheScreen()
    expect(screen.getByText("Not yet implemented")).toBeOnTheScreen()
  })

  it("leaves out Progress on a rejected submission", async () => {
    await render({ state: "REJECTED", statusMessage: "Previously rejected", channel: null })

    expect(await screen.findByText("Previously rejected")).toBeOnTheScreen()
    expect(screen.queryByText("Progress")).not.toBeOnTheScreen()
  })

  it("leaves out Your submission when there are no details to show", async () => {
    await render({
      state: "REJECTED",
      statusMessage: "Previously rejected",
      channel: null,
      condition: null,
      courierHandoff: null,
      phoneNumber: null,
      userAddress: null,
    })

    expect(await screen.findByText("Previously rejected")).toBeOnTheScreen()
    expect(screen.queryByText("Your submission")).not.toBeOnTheScreen()
  })

  it("goes back to Listings from the header", async () => {
    await render()

    await fireEvent.press(await screen.findByLabelText("Back to Listings"))

    expect(screen.getByText("Listings")).toBeOnTheScreen()
    expect(goBack).toHaveBeenCalledTimes(1)
  })

  it("shows a work in auction review, which can’t be changed", async () => {
    await render(IN_REVIEW)

    expect(await screen.findByText("Artnet Auction")).toBeOnTheScreen()
    expect(screen.getByText("In review with our auction specialists")).toBeOnTheScreen()
    expect(
      screen.getByText("We’ll let you know if it’s selected for an upcoming sale.")
    ).toBeOnTheScreen()
    expect(
      screen.getByText("You can’t make changes while your work is in review.")
    ).toBeOnTheScreen()
    expect(
      screen.getByText("Estimate pending. Your specialist will set this after review.")
    ).toBeOnTheScreen()
    expect(screen.getByText("3611 Drive Way, Sag Harbor, NY 11963, US")).toBeOnTheScreen()
    expect(screen.getByText("Lorik Ibrahimi · +1 ••• ••• 4471")).toBeOnTheScreen()
    expect(screen.queryByTestId("remove-listing-button")).not.toBeOnTheScreen()
    expect(screen.queryByText(/Edit/)).not.toBeOnTheScreen()
    expect(screen.queryByText("Your asking price")).not.toBeOnTheScreen()
    expect(screen.queryByText("View listing")).not.toBeOnTheScreen()
  })

  it("leaves out the location until the seller gives one", async () => {
    await render({ userAddress: null })

    expect(await screen.findByText("Artsy shipping · courier collection")).toBeOnTheScreen()
    expect(screen.queryByText("Location")).not.toBeOnTheScreen()
  })

  it("leaves out the price box without a listed price", async () => {
    await render({ priceListed: null })

    expect(await screen.findByText("Pablo Picasso")).toBeOnTheScreen()
    expect(screen.queryByText("Your asking price")).not.toBeOnTheScreen()
  })

  it("refetches when My Collection refreshes, keeping the listing on screen", async () => {
    const view = await render({ state: "ACCEPTED", priceListed: null })

    expect(await screen.findByText("Pablo Picasso")).toBeOnTheScreen()
    expect(view.env.mock.getAllOperations()).toHaveLength(0)

    await act(() => {
      RefreshEvents.emit(MY_COLLECTION_REFRESH_KEY)
    })

    expect(view.env.mock.getAllOperations()).toHaveLength(1)
    expect(screen.getByText("Pablo Picasso")).toBeOnTheScreen()
    await view.mockResolveLastOperation({
      Me: () => ({ resaleSubmission: resaleSubmission() }),
    })

    expect(await screen.findByText("US$5,000")).toBeOnTheScreen()
  })

  it("shows the failure view with a back button when the query fails and refetches on retry", async () => {
    const env = getMockRelayEnvironment()
    await renderWithWrappers(<MyCollectionListingQueryRenderer resaleSubmissionID="submission-1" />)

    await act(() => {
      env.mock.rejectMostRecentOperation(new Error("Network request failed"))
    })

    expect(await screen.findByText("Unable to load")).toBeOnTheScreen()
    expect(screen.getByLabelText("Go back")).toBeOnTheScreen()
    expect(env.mock.getAllOperations()).toHaveLength(0)

    await fireEvent.press(screen.getByLabelText("Retry"))

    await waitFor(() =>
      expect(env.mock.getMostRecentOperation().request.node.operation.name).toBe(
        "MyCollectionListingQuery"
      )
    )
    await act(() => {
      env.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Me: () => ({ resaleSubmission: resaleSubmission() }),
        })
      )
    })

    expect(await screen.findByText("Pablo Picasso")).toBeOnTheScreen()
  })

  it("goes back when the feature flag is off", async () => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMyCollectionArtwork: false })
    await renderWithWrappers(<MyCollectionListingQueryRenderer resaleSubmissionID="submission-1" />)

    await waitFor(() => expect(goBack).toHaveBeenCalledTimes(1))
    expect(screen.queryByText("Pablo Picasso")).not.toBeOnTheScreen()
  })

  it("opens the edit listing screen from the header’s Edit, the only edit link", async () => {
    await render(IN_PROGRESS)

    expect(await screen.findAllByText("Edit")).toHaveLength(1)
    expect(screen.queryByText("Edit price")).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Edit"))

    expect(navigate).toHaveBeenCalledWith("/my-collection/resale-submissions/submission-1/edit")
  })

  it("says View listing isn’t implemented yet", async () => {
    await render()

    await fireEvent.press(await screen.findByText("View listing"))

    expect(mockShowToast).toHaveBeenCalledWith("Not yet implemented", "bottom", {
      backgroundColor: "red100",
    })
    expect(navigate).not.toHaveBeenCalled()
  })

  it("continues an in-progress listing in the sell flow, with no View listing", async () => {
    await render(IN_PROGRESS)

    await fireEvent.press(await screen.findByText("Continue listing"))

    expect(navigate).toHaveBeenCalledWith("/my-collection/sell", {
      passProps: { resaleSubmissionID: "submission-1" },
    })
    expect(screen.queryByText("View listing")).not.toBeOnTheScreen()
  })

  it("leaves out Edit until the seller has answered everything", async () => {
    await render({ ...IN_PROGRESS, missingRequirements: ["packaging"] })

    expect(await screen.findByText("Continue listing")).toBeOnTheScreen()
    expect(screen.queryByText("Edit")).not.toBeOnTheScreen()
  })

  it("leaves out Edit when the submission can’t be edited", async () => {
    await render({ ...IN_PROGRESS, isEditable: false })

    expect(await screen.findByTestId("remove-listing-button")).toBeOnTheScreen()
    expect(screen.queryByText(/Edit/)).not.toBeOnTheScreen()
  })

  it("leaves out Remove listing when the submission can’t be canceled", async () => {
    await render({ ...IN_PROGRESS, isCancelable: false })

    expect(await screen.findByText("Edit")).toBeOnTheScreen()
    expect(screen.queryByTestId("remove-listing-button")).not.toBeOnTheScreen()
    expect(screen.queryByTestId("confirm-remove-listing-button")).not.toBeOnTheScreen()
  })

  describe("removing the listing", () => {
    const openConfirmation = async (view: Awaited<ReturnType<typeof render>>) => {
      await fireEvent.press(await screen.findByTestId("remove-listing-button"))
      return view
    }

    const confirmButton = () => screen.getByTestId("confirm-remove-listing-button")

    it("sends nothing until the collector confirms", async () => {
      const view = await openConfirmation(await render(IN_PROGRESS))

      expect(
        screen.getByText(
          "The work stays in your collection but will no longer be listed for sale. You can list it again at any time."
        )
      ).toBeOnTheScreen()
      expect(screen.getByText("Keep listing")).toBeOnTheScreen()
      expect(view.env.mock.getAllOperations()).toHaveLength(0)
    })

    it("cancels the submission, refreshes My Collection and goes back", async () => {
      const view = await openConfirmation(await render(IN_PROGRESS))

      await fireEvent.press(confirmButton())

      const operation = view.env.mock.getMostRecentOperation()
      expect(operation.request.node.operation.name).toBe("useCancelResaleSubmissionMutation")
      expect(operation.request.variables).toEqual({ input: { id: "submission-1" } })

      await view.mockResolveLastOperation({
        CancelResaleSubmissionPayload: () => ({
          resaleSubmissionOrError: {
            __typename: "CancelResaleSubmissionSuccess",
            resaleSubmission: { internalID: "submission-1", state: "CANCELED" },
          },
        }),
      })

      await waitFor(() => expect(goBack).toHaveBeenCalledTimes(1))
      expect(refreshMyCollection).toHaveBeenCalledTimes(1)
      expect(mockShowToast).not.toHaveBeenCalled()
    })

    it("marks the confirm button as disabled while the removal runs", async () => {
      await openConfirmation(await render(IN_PROGRESS))

      expect(confirmButton().props.accessibilityState).toEqual({ disabled: false })

      await fireEvent.press(confirmButton())

      await waitFor(() =>
        expect(confirmButton().props.accessibilityState).toEqual({ disabled: true })
      )
    })

    it("sends nothing when the collector keeps the listing", async () => {
      const view = await openConfirmation(await render(IN_PROGRESS))

      await fireEvent.press(screen.getByText("Keep listing"))

      expect(view.env.mock.getAllOperations()).toHaveLength(0)
      expect(goBack).not.toHaveBeenCalled()
    })

    it("shows a toast and stays when the mutation fails", async () => {
      const view = await openConfirmation(await render(IN_PROGRESS))

      await fireEvent.press(confirmButton())
      await view.mockResolveLastOperation({
        CancelResaleSubmissionPayload: () => ({
          resaleSubmissionOrError: {
            __typename: "CancelResaleSubmissionFailure",
            mutationError: { message: "Nope" },
          },
        }),
      })

      await waitFor(() =>
        expect(mockShowToast).toHaveBeenCalledWith(
          "We couldn’t remove this listing. Please try again.",
          "bottom",
          expect.objectContaining({ backgroundColor: "red100" })
        )
      )
      expect(goBack).not.toHaveBeenCalled()
      expect(refreshMyCollection).not.toHaveBeenCalled()
    })
  })
})
