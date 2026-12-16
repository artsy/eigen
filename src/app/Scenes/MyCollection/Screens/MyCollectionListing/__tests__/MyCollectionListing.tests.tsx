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
    {
      internalID: "photo-1",
      url: "https://example.com/1.jpg",
      largeUrl: "https://example.com/1-large.jpg",
    },
    {
      internalID: "photo-2",
      url: "https://example.com/2.jpg",
      largeUrl: "https://example.com/2-large.jpg",
    },
  ],
  courierHandoff: "COURIER_PICKUP",
  hasCertificateOfAuthenticity: null,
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

const MISSING_ANSWERS: Partial<ResaleSubmission> = {
  ...IN_PROGRESS,
  missingRequirements: ["packaging"],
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

  it("shows a rejected submission with its heading and no actions", async () => {
    await render({ state: "REJECTED", statusMessage: "Previously rejected", channel: null })

    expect(await screen.findByText("We can’t take this to auction yet")).toBeOnTheScreen()
    expect(screen.queryByText("Previously rejected")).not.toBeOnTheScreen()
    expect(screen.queryByText("Edit")).not.toBeOnTheScreen()
    expect(screen.queryByText("View listing")).not.toBeOnTheScreen()
    expect(screen.queryByText("Continue listing")).not.toBeOnTheScreen()
    expect(screen.queryByTestId("remove-listing-button")).not.toBeOnTheScreen()
  })

  describe("headings", () => {
    it.each([
      ["ACCEPTED", "Finish your listing", "Add the remaining details to submit it."],
      [
        "REJECTED",
        "We can’t take this to auction yet",
        "Our auction specialists reviewed your submission and can’t include it in our current sales. We’ll let you know if that changes.",
      ],
      ["CANCELED", "Listing no longer available", "This work is no longer listed for sale."],
    ] as const)(
      "shows the %s heading instead of the status message",
      async (state, title, message) => {
        await render({
          state,
          statusMessage: "Status from Metaphysics",
          missingRequirements: ["packaging"],
        })

        expect(await screen.findByText(title)).toBeOnTheScreen()
        expect(screen.getByText(message)).toBeOnTheScreen()
        expect(screen.queryByText("Status from Metaphysics")).not.toBeOnTheScreen()
      }
    )
  })

  describe("auction wording", () => {
    const AUCTION_IN_PROGRESS = { ...MISSING_ANSWERS, channel: "AUCTION" } as const

    it("says submission, not listing, for an auction submission in progress", async () => {
      await render(AUCTION_IN_PROGRESS)

      expect(await screen.findByText("Finish your submission")).toBeOnTheScreen()
      expect(screen.getByText("Add the remaining details to submit it.")).toBeOnTheScreen()
      expect(screen.getByText("Continue submission")).toBeOnTheScreen()
      expect(
        within(screen.getByTestId("remove-listing-button")).getByText("Withdraw submission")
      ).toBeOnTheScreen()
      expect(screen.queryByText("Finish your listing")).not.toBeOnTheScreen()
      expect(screen.queryByText("Continue listing")).not.toBeOnTheScreen()
    })

    it("says submission when the channel is unknown", async () => {
      await render({ ...MISSING_ANSWERS, channel: null })

      expect(await screen.findByText("Finish your submission")).toBeOnTheScreen()
      expect(
        within(screen.getByTestId("remove-listing-button")).getByText("Withdraw submission")
      ).toBeOnTheScreen()
    })

    it("keeps the listing wording for a marketplace listing in progress", async () => {
      await render({ ...MISSING_ANSWERS, channel: "MARKETPLACE" })

      expect(await screen.findByText("Finish your listing")).toBeOnTheScreen()
      expect(screen.getByText("Continue listing")).toBeOnTheScreen()
      expect(
        within(screen.getByTestId("remove-listing-button")).getByText("Remove listing")
      ).toBeOnTheScreen()
      expect(screen.queryByText("Finish your submission")).not.toBeOnTheScreen()
    })

    it("asks to withdraw the submission", async () => {
      const view = await render(AUCTION_IN_PROGRESS)

      await fireEvent.press(await screen.findByTestId("remove-listing-button"))

      expect(screen.getByText("Withdraw this submission?")).toBeOnTheScreen()
      expect(
        screen.getByText(
          "The work stays in your collection. Our specialists won’t review it unless you submit it again."
        )
      ).toBeOnTheScreen()
      expect(screen.getAllByText("Withdraw submission")).toHaveLength(2)
      expect(screen.getByText("Keep submission")).toBeOnTheScreen()
      expect(screen.queryByText("Remove this listing?")).not.toBeOnTheScreen()
      expect(view.env.mock.getAllOperations()).toHaveLength(0)
    })

    it("tells the seller the submission couldn’t be withdrawn", async () => {
      const view = await render(AUCTION_IN_PROGRESS)

      await fireEvent.press(await screen.findByTestId("remove-listing-button"))
      await fireEvent.press(screen.getByTestId("confirm-remove-listing-button"))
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
          "We couldn’t withdraw this submission. Please try again.",
          "bottom",
          expect.objectContaining({ backgroundColor: "red100" })
        )
      )
    })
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

      expect(await screen.findByText("We can’t take this to auction yet")).toBeOnTheScreen()
      expect(screen.queryByTestId("rejection-reasons")).not.toBeOnTheScreen()
    })
  })

  it("has no Progress section", async () => {
    await render()

    expect(await screen.findByText("View listing")).toBeOnTheScreen()
    expect(screen.queryByText("Progress")).not.toBeOnTheScreen()
    expect(screen.queryByText("Not yet implemented")).not.toBeOnTheScreen()
  })

  it("goes back to My Collection from a rejected submission", async () => {
    await render({ state: "REJECTED", statusMessage: "Previously rejected", channel: null })

    await fireEvent.press(await screen.findByText("Back to My Collection"))

    expect(goBack).toHaveBeenCalled()
  })

  it("offers no Back to My Collection button outside the rejected state", async () => {
    await render()

    expect(await screen.findByText("View listing")).toBeOnTheScreen()
    expect(screen.queryByText("Back to My Collection")).not.toBeOnTheScreen()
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

    expect(await screen.findByText("We can’t take this to auction yet")).toBeOnTheScreen()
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
    expect(screen.queryByText("Price")).not.toBeOnTheScreen()
    expect(
      screen.queryByText("Estimate pending. Your specialist will set this after review.")
    ).not.toBeOnTheScreen()
    expect(screen.getByText("3611 Drive Way, Sag Harbor, NY 11963, US")).toBeOnTheScreen()
    expect(screen.getByText("Lorik Ibrahimi · +1 ••• ••• 4471")).toBeOnTheScreen()
    expect(screen.queryByTestId("remove-listing-button")).not.toBeOnTheScreen()
    expect(screen.queryByText(/Edit/)).not.toBeOnTheScreen()
    expect(screen.queryByText("Your asking price")).not.toBeOnTheScreen()
    expect(screen.queryByText("View listing")).not.toBeOnTheScreen()
  })

  describe("certificate of authenticity", () => {
    it("shows Yes when the seller has one", async () => {
      await render({ ...IN_REVIEW, hasCertificateOfAuthenticity: true })

      expect(await screen.findByText("Certificate of authenticity")).toBeOnTheScreen()
      expect(screen.getByText("Yes")).toBeOnTheScreen()
    })

    it("shows No when the seller doesn’t have one", async () => {
      await render({ ...IN_REVIEW, hasCertificateOfAuthenticity: false })

      expect(await screen.findByText("Certificate of authenticity")).toBeOnTheScreen()
      expect(screen.getByText("No")).toBeOnTheScreen()
    })

    it("leaves the row out until the seller answers", async () => {
      await render(IN_REVIEW)

      expect(await screen.findByText("Artnet Auction")).toBeOnTheScreen()
      expect(screen.queryByText("Certificate of authenticity")).not.toBeOnTheScreen()
    })

    it("keeps Your submission when the certificate is the only answer", async () => {
      await render({
        state: "REJECTED",
        channel: null,
        condition: null,
        courierHandoff: null,
        phoneNumber: null,
        userAddress: null,
        hasCertificateOfAuthenticity: true,
      })

      expect(await screen.findByText("Your submission")).toBeOnTheScreen()
      expect(screen.getByText("Certificate of authenticity")).toBeOnTheScreen()
    })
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
    await render(MISSING_ANSWERS)

    await fireEvent.press(await screen.findByText("Continue listing"))

    expect(navigate).toHaveBeenCalledWith("/my-collection/sell", {
      passProps: { resaleSubmissionID: "submission-1" },
    })
    expect(screen.queryByText("View listing")).not.toBeOnTheScreen()
  })

  it("leaves out Edit until the seller has answered everything", async () => {
    await render(MISSING_ANSWERS)

    expect(await screen.findByText("Continue listing")).toBeOnTheScreen()
    expect(screen.queryByText("Edit")).not.toBeOnTheScreen()
  })

  it("leaves out Continue listing once nothing is missing, keeping the header Edit", async () => {
    await render(IN_PROGRESS)

    expect(await screen.findByText("Edit")).toBeOnTheScreen()
    expect(screen.queryByText("Continue listing")).not.toBeOnTheScreen()
  })

  it("shows the status, not the finish heading, once nothing is missing", async () => {
    await render({ ...IN_PROGRESS, statusMessage: "In progress" })

    expect(await screen.findByText("In progress")).toBeOnTheScreen()
    expect(screen.queryByText("Finish your listing")).not.toBeOnTheScreen()
    expect(screen.queryByText("Finish your submission")).not.toBeOnTheScreen()
  })

  it("leaves out Continue listing when the submission can’t be edited", async () => {
    await render({ ...MISSING_ANSWERS, isEditable: false })

    expect(await screen.findByText("Finish your listing")).toBeOnTheScreen()
    expect(screen.queryByText("Continue listing")).not.toBeOnTheScreen()
  })

  describe("condition photos", () => {
    it("opens the tapped photo and closes it again", async () => {
      await render()

      const thumbnails = await screen.findAllByLabelText("View photo")
      expect(thumbnails).toHaveLength(2)
      expect(screen.queryByLabelText("Close")).not.toBeOnTheScreen()

      await fireEvent.press(thumbnails[1])

      expect(screen.getByLabelText("Close")).toBeOnTheScreen()
      expect(JSON.stringify(screen.toJSON())).toContain(
        encodeURIComponent("https://example.com/2-large.jpg")
      )

      await fireEvent.press(screen.getByLabelText("Close"))

      expect(screen.queryByLabelText("Close")).not.toBeOnTheScreen()
    })

    it("closes when the backdrop is tapped", async () => {
      await render()

      await fireEvent.press((await screen.findAllByLabelText("View photo"))[0])
      await fireEvent.press(screen.getByLabelText("Close photo"))

      expect(screen.queryByLabelText("Close")).not.toBeOnTheScreen()
    })

    it("closes on the hardware back button", async () => {
      await render()

      await fireEvent.press((await screen.findAllByLabelText("View photo"))[0])
      await fireEvent(screen.getByTestId("listing-photo-viewer"), "requestClose")

      expect(screen.queryByLabelText("Close")).not.toBeOnTheScreen()
    })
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
