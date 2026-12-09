import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native"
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
  isCancelable: true,
  isEditable: true,
  state: "LISTED",
  statusMessage: "Submitted",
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

const IN_REVIEW: Partial<ResaleSubmission> = {
  state: "AUCTION_REVIEW",
  channel: "AUCTION",
  isEditable: false,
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

  it("shows a live listing with its price, progress and answers", async () => {
    await render()

    expect(
      await screen.findByText("Buyers can buy at your asking price or make an offer.")
    ).toBeOnTheScreen()
    expect(screen.getByText("Artsy Listing")).toBeOnTheScreen()
    expect(screen.getByText("Pablo Picasso")).toBeOnTheScreen()
    expect(screen.getByText("Guernica, 1937")).toBeOnTheScreen()
    expect(screen.getByText("US$5,000")).toBeOnTheScreen()
    expect(screen.getByText("You’ll receive US$4,250 after Artsy’s fee")).toBeOnTheScreen()
    expect(screen.getByLabelText("Submitted, done")).toBeOnTheScreen()
    expect(screen.getByLabelText("Live on Artsy, current step")).toBeOnTheScreen()
    expect(screen.getByLabelText("Sold, to do")).toBeOnTheScreen()
    expect(screen.getByText("Artsy shipping · courier collection")).toBeOnTheScreen()
    expect(screen.getByText("3611 Drive Way, Sag Harbor, NY 11963, US")).toBeOnTheScreen()
    expect(screen.getByText("Excellent · 2 photos")).toBeOnTheScreen()
    expect(
      within(screen.getByTestId("remove-listing-button")).getByText("Remove listing")
    ).toBeOnTheScreen()
  })

  it("shows a work in auction review, which can’t be changed", async () => {
    await render(IN_REVIEW)

    expect(await screen.findByText("In review with our auction specialists")).toBeOnTheScreen()
    expect(screen.getByText("Artnet Auction")).toBeOnTheScreen()
    expect(screen.getByLabelText("Specialist review, current step, In progress")).toBeOnTheScreen()
    expect(
      screen.getByText("You can’t make changes while your work is in review.")
    ).toBeOnTheScreen()
    expect(
      screen.getByText("Estimate pending. Your specialist will set this after review.")
    ).toBeOnTheScreen()
    expect(screen.getByText("3611 Drive Way, Sag Harbor, NY 11963, US")).toBeOnTheScreen()
    expect(screen.getByText("Lorik Ibrahimi · +1 ••• ••• 4471")).toBeOnTheScreen()
    expect(
      within(screen.getByTestId("remove-listing-button")).getByText("Withdraw submission")
    ).toBeOnTheScreen()
    expect(screen.queryByText(/Edit/)).not.toBeOnTheScreen()
    expect(screen.queryByText("Your asking price")).not.toBeOnTheScreen()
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
    const view = await render({ state: "ACCEPTED", statusMessage: "In progress" })

    expect(await screen.findByText("In progress")).toBeOnTheScreen()
    expect(view.env.mock.getAllOperations()).toHaveLength(0)

    await act(() => {
      RefreshEvents.emit(MY_COLLECTION_REFRESH_KEY)
    })

    expect(view.env.mock.getAllOperations()).toHaveLength(1)
    expect(screen.getByText("In progress")).toBeOnTheScreen()
    await view.mockResolveLastOperation({
      Me: () => ({ resaleSubmission: resaleSubmission() }),
    })

    expect(
      await screen.findByText("Buyers can buy at your asking price or make an offer.")
    ).toBeOnTheScreen()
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

  it.each([
    ["Edit price", () => screen.findByText("Edit price")],
    ["Edit Shipping", () => screen.findByLabelText("Edit Shipping")],
    ["Edit Location", () => screen.findByLabelText("Edit Location")],
  ])("opens the edit listing screen from %s", async (_, findLink) => {
    await render()

    await fireEvent.press(await findLink())

    expect(navigate).toHaveBeenCalledWith("/my-collection/resale-submissions/submission-1/edit")
  })

  it("continues an in-progress listing in the sell flow", async () => {
    await render({ state: "ACCEPTED", statusMessage: "In progress" })

    await fireEvent.press(await screen.findByText("Continue listing"))

    expect(navigate).toHaveBeenCalledWith("/my-collection/sell", {
      passProps: { resaleSubmissionID: "submission-1" },
    })
  })

  it("leaves out the edit links when the submission can’t be edited", async () => {
    await render({ isEditable: false })

    expect(await screen.findByTestId("remove-listing-button")).toBeOnTheScreen()
    expect(screen.queryByText(/Edit/)).not.toBeOnTheScreen()
  })

  it("leaves out Remove listing when the submission can’t be canceled", async () => {
    await render({ isCancelable: false })

    expect(await screen.findByText("Edit price")).toBeOnTheScreen()
    expect(screen.queryByTestId("remove-listing-button")).not.toBeOnTheScreen()
    expect(screen.queryByTestId("confirm-remove-listing-button")).not.toBeOnTheScreen()
  })

  it("asks before withdrawing a work in auction review", async () => {
    await render(IN_REVIEW)

    await fireEvent.press(await screen.findByTestId("remove-listing-button"))

    expect(screen.getByText("Withdraw this submission?")).toBeOnTheScreen()
    expect(screen.getByText("Keep submission")).toBeOnTheScreen()
  })

  describe("removing the listing", () => {
    const openConfirmation = async (view: Awaited<ReturnType<typeof render>>) => {
      await fireEvent.press(await screen.findByTestId("remove-listing-button"))
      return view
    }

    const confirmButton = () => screen.getByTestId("confirm-remove-listing-button")

    it("sends nothing until the collector confirms", async () => {
      const view = await openConfirmation(await render())

      expect(
        screen.getByText(
          "The work stays in your collection but will no longer be listed for sale. You can list it again at any time."
        )
      ).toBeOnTheScreen()
      expect(screen.getByText("Keep listing")).toBeOnTheScreen()
      expect(view.env.mock.getAllOperations()).toHaveLength(0)
    })

    it("cancels the submission, refreshes My Collection and goes back", async () => {
      const view = await openConfirmation(await render())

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
      await openConfirmation(await render())

      expect(confirmButton().props.accessibilityState).toEqual({ disabled: false })

      await fireEvent.press(confirmButton())

      await waitFor(() =>
        expect(confirmButton().props.accessibilityState).toEqual({ disabled: true })
      )
    })

    it("sends nothing when the collector keeps the listing", async () => {
      const view = await openConfirmation(await render())

      await fireEvent.press(screen.getByText("Keep listing"))

      expect(view.env.mock.getAllOperations()).toHaveLength(0)
      expect(goBack).not.toHaveBeenCalled()
    })

    it("shows a toast and stays when the mutation fails", async () => {
      const view = await openConfirmation(await render())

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
