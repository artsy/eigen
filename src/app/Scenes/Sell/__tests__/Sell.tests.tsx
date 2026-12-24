import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native"
import { Sell } from "app/Scenes/Sell/Sell"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { dismissModal, goBack, navigate } from "app/system/navigation/navigate"
import { getConvertedImageUrlFromS3 } from "app/utils/getConvertedImageUrlFromS3"
import { getLocationDetails, getLocationPredictions } from "app/utils/googleMaps"
import { prepareImageForUpload } from "app/utils/prepareImageForUpload"
import { refreshMyCollection } from "app/utils/refreshHelpers"
import { showPhotoActionSheet } from "app/utils/requestPhotos"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { Alert, BackHandler } from "react-native"
import { MockResolvers } from "relay-test-utils/lib/RelayMockPayloadGenerator"

// setupJest stubs useNavigation, but this test drives the real stack
jest.mock("@react-navigation/native", () => jest.requireActual("@react-navigation/native"))

const mockShowToast = jest.fn()
jest.mock("app/Components/Toast/toastHook", () => ({
  useToast: () => ({ show: mockShowToast }),
}))

jest.mock("app/utils/getConvertedImageUrlFromS3", () => ({
  getConvertedImageUrlFromS3: jest.fn(),
}))

jest.mock("app/utils/requestPhotos", () => ({ showPhotoActionSheet: jest.fn() }))
jest.mock("app/utils/prepareImageForUpload", () => ({
  prepareImageForUpload: jest.fn((path: string) => Promise.resolve(path)),
}))
// PhoneInput checks numbers with a query of its own, which would take the place of the step’s
// queries in the mock environment. A full US number passes.
jest.mock("app/utils/validatePhoneNumber", () => ({
  validatePhoneNumber: jest.fn(
    async ({ national }: { national: string }) => national.replace(/\D/g, "").length === 10
  ),
}))

jest.mock("app/utils/googleMaps", () => ({
  getLocationPredictions: jest.fn(),
  getLocationDetails: jest.fn(),
}))

jest.mock("app/utils/refreshHelpers", () => ({
  ...jest.requireActual("app/utils/refreshHelpers"),
  refreshMyCollection: jest.fn(),
}))

const SAVED_ADDRESS = {
  internalID: "address-1",
  name: "Collector",
  addressLine1: "401 Broadway",
  city: "New York",
  region: "NY",
  postalCode: "10013",
  country: "US",
  isDefault: true,
}

const NEW_PLACE = { id: "place-2", name: "1 Main St, Brooklyn, NY, USA" }

const NEW_ADDRESS = {
  ...SAVED_ADDRESS,
  internalID: "address-2",
  addressLine1: "1 Main St",
  city: "Brooklyn",
  postalCode: "11201",
  isDefault: false,
}

type BackPressHandler = Parameters<typeof BackHandler.addEventListener>[1]

/**
 * BackHandler never fires in the iOS test environment, so record the live listeners and call them
 * the way Android does: newest first, stopping at the first one that handles the press.
 */
const mockHardwareBack = () => {
  const listeners: BackPressHandler[] = []

  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_event, handler) => {
    listeners.push(handler)
    return { remove: () => listeners.splice(listeners.indexOf(handler), 1) }
  })

  return async () => {
    await act(() => {
      ;[...listeners]
        .reverse()
        .some((listener) => listener({ type: "hardwareBackPress", timeStamp: Date.now() }))
    })
  }
}

// What createResaleSubmissions answers for each work in the collection
const RESALE_SUBMISSIONS: Record<string, object> = {
  "id-a2": {
    state: "ACCEPTED",
    channel: "MARKETPLACE",
    recommendedPriceMin: { currencyPrefix: "US$", amount: "2,800" },
    recommendedPriceMax: { amount: "3,600" },
  },
  "id-c3": { state: "REJECTED", channel: null },
  "id-b4": { state: "ACCEPTED", channel: "AUCTION" },
}

const resaleSubmissionFor = (artworkID: string) => ({
  internalID: `resaleSubmission-${artworkID}`,
  recommendedPriceMin: null,
  recommendedPriceMax: null,
  conditionPhotos: [],
  notes: null,
  condition: null,
  // Answered, so tests that don’t touch the question can continue
  hasCertificateOfAuthenticity: false,
  priceListed: null,
  phoneNumber: null,
  packaging: null,
  packer: null,
  courierHandoff: null,
  ...RESALE_SUBMISSIONS[artworkID],
})

// `me` keeps one id across queries, as it does in the app
const collection = {
  Me: () => ({
    id: "me",
    myCollectionConnection: {
      edges: [
        {
          node: {
            id: "id-a2",
            internalID: "id-a2",
            title: "Sellable Work",
            artistNames: "Artist A",
          },
        },
        {
          node: {
            id: "id-c3",
            internalID: "id-c3",
            title: "Unsellable Work",
            artistNames: "Artist B",
          },
        },
        {
          node: {
            id: "id-b4",
            internalID: "id-b4",
            title: "Auction Work",
            artistNames: "Artist C",
          },
        },
      ],
    },
  }),
}

const { renderWithRelay } = setupTestWrapper({ Component: Sell })

const renderSell = async (resolvers: MockResolvers = collection) => {
  const view = await renderWithRelay(resolvers)
  await screen.findByTestId("artworkGridItem-Sellable Work")
  return view
}

type SellView = Awaited<ReturnType<typeof renderSell>>

const operationNames = (view: SellView) =>
  view.env.mock.getAllOperations().map((operation) => operation.request.node.operation.name)

/** Answers the create call for each work it sent, failing the ones in `failedIDs` */
const resolveVerify = async (view: SellView, failedIDs: string[] = []) => {
  await waitFor(() => expect(operationNames(view)).toContain("useCreateResaleSubmissionsMutation"))
  const { artworkIDs } = view.env.mock.getMostRecentOperation().request.variables.input

  await view.mockResolveLastOperation({
    CreateResaleSubmissionsPayload: () => ({
      resaleSubmissionsOrErrors: artworkIDs.map((artworkID: string) =>
        failedIDs.includes(artworkID)
          ? { __typename: "CreateResaleSubmissionFailure", artworkID }
          : {
              __typename: "CreateResaleSubmissionSuccess",
              artworkID,
              resaleSubmission: resaleSubmissionFor(artworkID),
            }
      ),
    }),
  })

  return artworkIDs as string[]
}

/** Answers a save from Step 2 or 3, and returns what it sent */
const resolveSave = async (
  view: SellView,
  outcome: "success" | "failure" = "success",
  savedSubmission: object = {}
) => {
  await waitFor(() => expect(operationNames(view)).toContain("useUpdateResaleSubmissionMutation"))
  const { input } = view.env.mock.getMostRecentOperation().request.variables

  await view.mockResolveLastOperation({
    UpdateResaleSubmissionPayload: () => ({
      resaleSubmissionOrError:
        outcome === "success"
          ? { __typename: "UpdateResaleSubmissionSuccess", resaleSubmission: savedSubmission }
          : { __typename: "UpdateResaleSubmissionFailure", mutationError: { message: "Nope" } },
    }),
  })

  return input
}

type ActiveArtwork = { internalID: string; artistNames: string; title?: string }

// Each step starts its query after the step change renders, which can lag behind the press on a
// busy CI runner. Wait for that operation to be pending, so we resolve it and not an older one.
const resolveWhenPending = async (
  view: SellView,
  operationName: string,
  resolvers: Parameters<SellView["mockResolveLastOperation"]>[0]
) => {
  await waitFor(() =>
    expect(view.env.mock.getMostRecentOperation().request.node.operation.name).toBe(operationName)
  )
  await view.mockResolveLastOperation(resolvers)
}

// Steps 2 and 3 load the active resale submission and its work. The shared ids keep generated
// ones from overwriting another work or submission in step 1.
const activeWorkResolvers = (artwork: ActiveArtwork, submission: object = {}) => ({
  Me: () => ({ id: "me" }),
  ResaleSubmission: () => ({
    id: `submission-${artwork.internalID}`,
    ...resaleSubmissionFor(artwork.internalID),
    ...submission,
  }),
  Artwork: () => ({ id: artwork.internalID, ...artwork }),
})

const resolveActiveArtwork = (view: SellView, artwork: ActiveArtwork) =>
  resolveWhenPending(view, "ConditionQuery", activeWorkResolvers(artwork))

// Step 3 also loads the saved addresses, which the earlier steps never asked for
const resolveLocationStep = (view: SellView, artwork: ActiveArtwork, submission: object = {}) =>
  resolveWhenPending(view, "LocationAndContactQuery", {
    ...activeWorkResolvers(artwork, {
      priceListed: { major: 3200, display: "US$3,200" },
      ...submission,
    }),
    // A fixed id lets a saved address update this list
    Me: () => ({ id: "me", addressConnection: { edges: [{ node: SAVED_ADDRESS }] } }),
  })

const openAuctionConditionStep = async (view: SellView) => {
  await fireEvent.press(screen.getByTestId("artworkGridItem-Auction Work"))
  await fireEvent.press(screen.getByText("Verify if sellable"))
  await resolveVerify(view)
  await fireEvent.press(await screen.findByText("Continue"))
  await fireEvent.press(await screen.findByText("Start submission"))
  await resolveActiveArtwork(view, { internalID: "id-b4", artistNames: "Artist C" })
  await screen.findByText("Step 2 · Condition")
}

const openWorksSummary = async (view: SellView) => {
  await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
  await fireEvent.press(screen.getByText("Verify if sellable"))
  await resolveVerify(view)
  await fireEvent.press(await screen.findByText("Continue"))
  await screen.findByText("Start listing")
}

describe("Sell", () => {
  beforeEach(() => {
    __globalStoreTestUtils__?.injectFeatureFlags({
      AREnableSellMyCollectionArtwork: true,
      AREnableSellMarketplaceChannel: true,
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
    jest.clearAllMocks()
  })

  it("starts on the first step", async () => {
    await renderSell()

    expect(screen.getByText("Step 1 · Decide Which Works to Sell")).toBeOnTheScreen()
    expect(screen.getByLabelText("Step 1 of 3")).toBeOnTheScreen()
    expect(screen.getByText(/Tap the works you’ve considered selling/)).toBeOnTheScreen()
  })

  it("starts on the second step for a given resale submission", async () => {
    await renderWithRelay(activeWorkResolvers({ internalID: "id-a2", artistNames: "Artist A" }), {
      resaleSubmissionID: "resaleSubmission-id-a2",
    })

    expect(await screen.findByText("Step 2 · Condition & Price")).toBeOnTheScreen()
    expect(screen.getByLabelText("Step 2 of 3")).toBeOnTheScreen()
    expect(screen.queryByText("Step 1 · Decide Which Works to Sell")).not.toBeOnTheScreen()
  })

  describe("editing a listing", () => {
    const artwork = { internalID: "id-a2", artistNames: "Artist A" }
    const OTHER_ADDRESS = {
      ...SAVED_ADDRESS,
      internalID: "address-2",
      addressLine1: "1 Main St",
      addressLine2: null,
      isDefault: false,
    }
    const savedAnswers = {
      condition: { value: "GOOD" },
      priceListed: { major: 3200 },
      notes: "Signed on the back",
      packaging: "FRAMED",
      packer: "SELLER",
      courierHandoff: "COURIER_PICKUP",
      phoneNumber: { originalNumber: "+12125550123" },
      // The listing was saved with an address other than the seller's default
      userAddress: OTHER_ADDRESS,
    }

    const renderEditListing = (submission: object = {}) =>
      renderWithRelay(
        {
          ...activeWorkResolvers(artwork, { ...savedAnswers, ...submission }),
          Me: () => ({
            id: "me",
            addressConnection: { edges: [{ node: SAVED_ADDRESS }, { node: OTHER_ADDRESS }] },
          }),
        },
        { resaleSubmissionID: "resaleSubmission-id-a2", editing: true }
      )

    const saveChanges = async () => {
      await waitFor(() => expect(screen.getByText("Save changes")).toBeEnabled())
      await fireEvent.press(screen.getByText("Save changes"))
    }

    it("shows the condition, price, shipping and contact answers on one screen, filled in", async () => {
      await renderEditListing()

      expect(await screen.findByText("Edit listing")).toBeOnTheScreen()
      expect(screen.queryByLabelText("Step 2 of 3")).not.toBeOnTheScreen()
      expect(screen.queryByText(/^Step \d ·/)).not.toBeOnTheScreen()
      expect(screen.getByRole("radio", { name: /^Good\./ })).toBeChecked()
      expect(screen.getByLabelText("Asking price")).toHaveDisplayValue("3,200")
      expect(screen.getByLabelText("Notes")).toHaveDisplayValue("Signed on the back")
      for (const option of [/^Framed\./, /^I’ll pack it\./, /^Courier needs to collect\./]) {
        expect(screen.getByRole("radio", { name: option })).toBeChecked()
      }
      expect(screen.getByLabelText("Mobile number")).toHaveDisplayValue("(212) 555-0123")
    })

    it("keeps Save changes disabled until something changes", async () => {
      await renderEditListing()

      expect(await screen.findByText("Edit listing")).toBeOnTheScreen()
      expect(screen.getByText("Save changes")).toBeDisabled()

      await fireEvent.press(screen.getByRole("radio", { name: /^Rolled\./ }))
      await waitFor(() => expect(screen.getByText("Save changes")).toBeEnabled())
    })

    it("disables Save changes again when the change is undone", async () => {
      await renderEditListing()

      await fireEvent.press(await screen.findByRole("radio", { name: /^Rolled\./ }))
      await waitFor(() => expect(screen.getByText("Save changes")).toBeEnabled())
      await fireEvent.press(screen.getByRole("radio", { name: /^Framed\./ }))

      await waitFor(() => expect(screen.getByText("Save changes")).toBeDisabled())
    })

    it("shows the address saved on the listing, not the default", async () => {
      await renderEditListing()

      const card = within(await screen.findByTestId("sell-selected-address"))
      expect(card.getByText("1 Main St")).toBeOnTheScreen()
      expect(card.queryByText(/Default address/i)).not.toBeOnTheScreen()
    })

    it("saves both steps and the saved address in one call, then closes", async () => {
      const view = await renderEditListing()

      await fireEvent.press(await screen.findByRole("radio", { name: /^Rolled\./ }))
      await fireEvent.changeText(screen.getByLabelText("Asking price"), "3500")
      await saveChanges()

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-a2",
        condition: "GOOD",
        notes: "Signed on the back",
        hasCertificateOfAuthenticity: false,
        priceListed: "3500",
        phoneNumber: "+12125550123",
        userAddressID: "address-2",
        packaging: "ROLLED",
        packer: "SELLER",
        courierHandoff: "COURIER_PICKUP",
      })
      await waitFor(() => expect(dismissModal).toHaveBeenCalledTimes(1))
      expect(mockShowToast).toHaveBeenCalledWith("Your listing has been updated.", "bottom")
    })

    describe("for an auction submission", () => {
      const auction = { channel: "AUCTION", priceListed: null }

      it("words the title and the saved toast as a submission", async () => {
        const view = await renderEditListing(auction)

        expect(await screen.findByText("Edit submission")).toBeOnTheScreen()
        expect(screen.queryByText("Edit listing")).not.toBeOnTheScreen()

        await fireEvent.press(await screen.findByRole("radio", { name: /^Fair\./ }))
        await saveChanges()
        await resolveSave(view)

        await waitFor(() =>
          expect(mockShowToast).toHaveBeenCalledWith("Your submission has been updated.", "bottom")
        )
      })

      it("asks before closing with unsaved changes, in submission wording", async () => {
        const alertSpy = jest.spyOn(Alert, "alert")
        await renderEditListing(auction)

        await fireEvent.press(await screen.findByRole("radio", { name: /^Fair\./ }))
        await fireEvent.press(screen.getByLabelText("Close"))

        expect(alertSpy).toHaveBeenCalledWith(
          "Leave without saving?",
          "Your changes to this submission won’t be saved.",
          expect.any(Array)
        )
      })
    })

    it("sends the phone number the seller types", async () => {
      const view = await renderEditListing()

      await fireEvent.changeText(await screen.findByLabelText("Mobile number"), "212 555 0199")
      await saveChanges()

      expect(await resolveSave(view)).toMatchObject({ phoneNumber: "+1 (212) 555-0199" })
    })

    it("needs a certificate of authenticity answer when the submission has none", async () => {
      const view = await renderEditListing({ hasCertificateOfAuthenticity: null })

      expect(await screen.findByRole("radio", { name: /^Yes\./ })).not.toBeChecked()
      expect(screen.getByRole("radio", { name: /^No\./ })).not.toBeChecked()
      expect(screen.getByText("Save changes")).toBeDisabled()

      await fireEvent.press(screen.getByRole("radio", { name: /^Yes\./ }))
      await saveChanges()

      expect(await resolveSave(view)).toMatchObject({ hasCertificateOfAuthenticity: true })
    })

    it("needs a phone number when the submission has none", async () => {
      await renderEditListing({ phoneNumber: null })

      expect(await screen.findByLabelText("Mobile number")).toHaveDisplayValue("")
      expect(screen.getByText("Save changes")).toBeDisabled()

      await fireEvent.changeText(screen.getByLabelText("Mobile number"), "212 555 0199")
      await waitFor(() => expect(screen.getByText("Save changes")).toBeEnabled())
    })

    it("sends the address the seller picks", async () => {
      const view = await renderEditListing()

      await fireEvent.press(await screen.findByLabelText("Change address"))
      await fireEvent.press(screen.getByRole("radio", { name: /^Collector, 401 Broadway/ }))
      await fireEvent.press(screen.getByText("Use this address"))
      await saveChanges()

      expect(await resolveSave(view)).toMatchObject({ userAddressID: "address-1" })
    })

    it("sends the default address when the submission has none", async () => {
      const view = await renderEditListing({ userAddress: null })

      await waitFor(() =>
        expect(
          within(screen.getByTestId("sell-selected-address")).getByText(/^401 Broadway/)
        ).toBeOnTheScreen()
      )
      await fireEvent.changeText(screen.getByLabelText("Notes"), "Signed and dated")
      await saveChanges()

      expect(await resolveSave(view)).toMatchObject({ userAddressID: "address-1" })
    })

    it("saves an auction work without a price or shipping answers", async () => {
      const view = await renderEditListing({
        channel: "AUCTION",
        priceListed: null,
        packaging: null,
        packer: null,
        courierHandoff: null,
      })

      await fireEvent.press(await screen.findByRole("radio", { name: /^Fair\./ }))
      expect(screen.queryByLabelText("Asking price")).not.toBeOnTheScreen()
      await saveChanges()

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-a2",
        condition: "FAIR",
        notes: "Signed on the back",
        hasCertificateOfAuthenticity: false,
        phoneNumber: "+12125550123",
        userAddressID: "address-2",
      })
    })

    it("stays open with the answers when the save fails", async () => {
      const view = await renderEditListing()

      await fireEvent.changeText(await screen.findByLabelText("Asking price"), "3500")
      await saveChanges()
      await resolveSave(view, "failure")

      await waitFor(() => expect(mockShowToast).toHaveBeenCalled())
      expect(dismissModal).not.toHaveBeenCalled()
      expect(screen.getByLabelText("Asking price")).toHaveDisplayValue("3,500")
    })

    it("closes straight away without changes", async () => {
      const alertSpy = jest.spyOn(Alert, "alert")
      await renderEditListing()

      await fireEvent.press(await screen.findByLabelText("Close"))

      expect(alertSpy).not.toHaveBeenCalled()
      expect(dismissModal).toHaveBeenCalledTimes(1)
    })

    it("asks before closing with unsaved changes", async () => {
      const alertSpy = jest.spyOn(Alert, "alert")
      await renderEditListing()

      await fireEvent.press(await screen.findByRole("radio", { name: /^Rolled\./ }))
      await fireEvent.press(screen.getByLabelText("Close"))

      expect(alertSpy).toHaveBeenCalledWith(
        "Leave without saving?",
        "Your changes to this listing won’t be saved.",
        expect.any(Array)
      )
      expect(dismissModal).not.toHaveBeenCalled()
    })

    it("can’t be closed while it saves", async () => {
      const alertSpy = jest.spyOn(Alert, "alert")
      const view = await renderEditListing()

      await fireEvent.press(await screen.findByRole("radio", { name: /^Rolled\./ }))
      await saveChanges()
      await waitFor(() =>
        expect(operationNames(view)).toContain("useUpdateResaleSubmissionMutation")
      )
      await fireEvent.press(screen.getByLabelText("Close"))

      expect(alertSpy).not.toHaveBeenCalled()
      expect(dismissModal).not.toHaveBeenCalled()
    })
  })

  it("fills steps 2 and 3 in with the answers saved on the submission", async () => {
    const savedAnswers = {
      condition: { value: "GOOD" },
      priceListed: { major: 3200 },
      notes: "Signed on the back",
      packaging: "FRAMED",
      packer: "SELLER",
      courierHandoff: "COURIER_PICKUP",
      phoneNumber: { originalNumber: "+12125550123" },
    }
    const artwork = { internalID: "id-a2", artistNames: "Artist A" }
    const view = await renderWithRelay(activeWorkResolvers(artwork, savedAnswers), {
      resaleSubmissionID: "resaleSubmission-id-a2",
    })

    expect(await screen.findByRole("radio", { name: /^Good\./ })).toBeChecked()
    expect(screen.getByLabelText("Asking price")).toHaveDisplayValue("3,200")
    expect(screen.getByLabelText("Notes")).toHaveDisplayValue("Signed on the back")
    await fireEvent.press(screen.getByText("Confirm Listing Price"))
    expect(await resolveSave(view)).toEqual({
      id: "resaleSubmission-id-a2",
      condition: "GOOD",
      notes: "Signed on the back",
      hasCertificateOfAuthenticity: false,
      priceListed: "3200",
    })

    await resolveLocationStep(view, artwork, savedAnswers)
    for (const option of [/^Framed\./, /^I’ll pack it\./, /^Courier needs to collect\./]) {
      await waitFor(() => expect(screen.getByRole("radio", { name: option })).toBeChecked())
    }
    expect(screen.getByLabelText("Mobile number")).toHaveDisplayValue("(212) 555-0123")
    await waitFor(() => expect(screen.getByText("List Artwork")).toBeEnabled())
  })

  it("fills in the certificate of authenticity answer saved on an auction submission", async () => {
    const artwork = { internalID: "id-b4", artistNames: "Artist C" }
    const view = await renderWithRelay(
      activeWorkResolvers(artwork, {
        condition: { value: "GOOD" },
        hasCertificateOfAuthenticity: false,
      }),
      { resaleSubmissionID: "resaleSubmission-id-b4" }
    )

    expect(await screen.findByRole("radio", { name: /^No\./ })).toBeChecked()
    expect(screen.getByRole("radio", { name: /^Yes\./ })).not.toBeChecked()

    await fireEvent.press(screen.getByText("Continue"))
    expect(await resolveSave(view)).toEqual({
      id: "resaleSubmission-id-b4",
      condition: "GOOD",
      notes: "",
      hasCertificateOfAuthenticity: false,
    })
  })

  it("asks for confirmation before closing a flow opened on the second step", async () => {
    const alertSpy = jest.spyOn(Alert, "alert")
    await renderWithRelay(activeWorkResolvers({ internalID: "id-a2", artistNames: "Artist A" }), {
      resaleSubmissionID: "resaleSubmission-id-a2",
    })

    await fireEvent.press(await screen.findByLabelText("Close"))

    expect(alertSpy).toHaveBeenCalledWith("Leave this flow?", expect.any(String), expect.any(Array))
    expect(dismissModal).not.toHaveBeenCalled()
  })

  it("refreshes My Collection when the flow is left", async () => {
    await renderSell()
    jest.mocked(refreshMyCollection).mockClear()

    await screen.unmount()

    expect(refreshMyCollection).toHaveBeenCalledTimes(1)
  })

  it("closes straight away when the feature flag is off", async () => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMyCollectionArtwork: false })
    await renderWithWrappers(<Sell />)

    expect(screen.queryByText("Step 1 · Decide Which Works to Sell")).not.toBeOnTheScreen()
    expect(dismissModal).toHaveBeenCalledTimes(1)
  })

  it("hides a work verified on an earlier visit when the flow opens again", async () => {
    const view = await renderSell()
    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))
    await resolveVerify(view)
    await view.unmount()

    // Throws if the screen reads its cached copy instead of asking again
    await renderWithRelay({
      Me: () => {
        const me = collection.Me()
        // The server leaves out works with an active resale submission
        const [, ...rest] = me.myCollectionConnection.edges
        return { ...me, myCollectionConnection: { edges: rest } }
      },
    })

    expect(await screen.findByTestId("artworkGridItem-Auction Work")).toBeOnTheScreen()
    expect(screen.queryByTestId("artworkGridItem-Sellable Work")).not.toBeOnTheScreen()
  })

  it("keeps the verify button disabled until a work is selected", async () => {
    await renderSell()

    expect(screen.getByText("Verify if sellable")).toBeDisabled()

    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    expect(screen.getByText("Verify if sellable")).toBeEnabled()
    expect(navigate).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    expect(screen.getByText("Verify if sellable")).toBeDisabled()
  })

  it("previews only the sellable works still ticked, each with its sales channel", async () => {
    const view = await renderSell()

    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    await fireEvent.press(screen.getByTestId("artworkGridItem-Unsellable Work"))
    await fireEvent.press(screen.getByTestId("artworkGridItem-Auction Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))
    expect(await resolveVerify(view)).toEqual(["id-a2", "id-c3", "id-b4"])
    expect(await screen.findByText("Not able to sell today")).toBeOnTheScreen()

    await fireEvent.press(await screen.findByRole("checkbox", { name: "Artist C, Auction Work" }))
    await fireEvent.press(screen.getByText("Continue"))

    expect(await screen.findByText("Artsy Listing")).toBeOnTheScreen()
    expect(screen.getByText("Artist A")).toBeOnTheScreen()
    expect(screen.getByText("Start listing")).toBeOnTheScreen()
    expect(screen.queryByText("Artist B")).not.toBeOnTheScreen()
    expect(screen.queryByText("Artist C")).not.toBeOnTheScreen()
    expect(screen.queryByText("Start submission")).not.toBeOnTheScreen()
  })

  it("puts a marketplace work under “Not able to sell today” while the Artsy Listing channel is off", async () => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMarketplaceChannel: false })
    const view = await renderSell()

    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    await fireEvent.press(screen.getByTestId("artworkGridItem-Auction Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))
    await resolveVerify(view)

    expect(await screen.findByRole("checkbox", { name: "Artist C, Auction Work" })).toBeChecked()
    expect(
      screen.queryByRole("checkbox", { name: "Artist A, Sellable Work" })
    ).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Not able to sell today"))
    expect(screen.getAllByText("Sellable Work")).toHaveLength(2)

    await fireEvent.press(screen.getByText("Continue"))

    expect(await screen.findByText("Artnet Auction")).toBeOnTheScreen()
    expect(screen.getByText("Start submission")).toBeOnTheScreen()
    expect(screen.queryByText("Artsy Listing")).not.toBeOnTheScreen()
    expect(screen.queryByLabelText("About sales channels")).not.toBeOnTheScreen()
  })

  it("unticks and reticks every sellable work with Select all", async () => {
    const view = await renderSell()

    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    await fireEvent.press(screen.getByTestId("artworkGridItem-Auction Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))
    await resolveVerify(view)

    const selectAll = await screen.findByRole("checkbox", { name: "Select all" })
    expect(selectAll).toBeChecked()

    await fireEvent.press(selectAll)
    expect(screen.getByRole("checkbox", { name: "Select all" })).not.toBeChecked()
    expect(screen.getByRole("checkbox", { name: "Artist A, Sellable Work" })).not.toBeChecked()
    expect(screen.getByText("Continue")).toBeDisabled()

    await fireEvent.press(screen.getByRole("checkbox", { name: "Select all" }))
    expect(screen.getByRole("checkbox", { name: "Artist A, Sellable Work" })).toBeChecked()
    expect(screen.getByText("Continue")).toBeEnabled()
  })

  it("sends a work only once, even when verified again", async () => {
    const view = await renderSell()
    await openWorksSummary(view)

    await fireEvent.press(screen.getByLabelText("Go back"))
    await fireEvent.press(await screen.findByTestId("artworkGridItem-Auction Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))

    expect(await resolveVerify(view)).toEqual(["id-b4"])
    expect(await screen.findByText("Continue")).toBeOnTheScreen()
  })

  it("keeps the sheet closed when a work fails, then retries only that work", async () => {
    const view = await renderSell()

    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    await fireEvent.press(screen.getByTestId("artworkGridItem-Auction Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))
    await resolveVerify(view, ["id-b4"])

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        "We couldn’t check your works. Please try again.",
        "bottom",
        expect.objectContaining({ backgroundColor: "red100" })
      )
    )
    expect(screen.queryByText("Continue")).not.toBeOnTheScreen()

    // The toast shows a moment before the button stops loading, and a loading button ignores presses
    await waitFor(() => expect(screen.getByText("Verify if sellable")).toBeVisible())
    await fireEvent.press(screen.getByText("Verify if sellable"))
    expect(await resolveVerify(view)).toEqual(["id-b4"])
    expect(await screen.findByText("Continue")).toBeOnTheScreen()
  })

  it("shows an error when the request fails", async () => {
    const view = await renderSell()

    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))
    await waitFor(() =>
      expect(operationNames(view)).toContain("useCreateResaleSubmissionsMutation")
    )
    await view.mockRejectLastOperation(new Error("Network request failed"))

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        "We couldn’t check your works. Please try again.",
        "bottom",
        expect.objectContaining({ backgroundColor: "red100" })
      )
    )
    expect(screen.getByText("Verify if sellable")).toBeEnabled()
  })

  it("ignores taps on the grid while the works are being checked", async () => {
    const view = await renderSell()

    await fireEvent.press(screen.getByTestId("artworkGridItem-Sellable Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))
    await fireEvent.press(screen.getByTestId("artworkGridItem-Auction Work"))

    expect(await resolveVerify(view)).toEqual(["id-a2"])
    expect(await screen.findByText("We can help with these works today")).toBeOnTheScreen()
  })

  it("walks through every step and shows the confirmation on submit", async () => {
    const view = await renderSell()

    await openWorksSummary(view)
    expect(screen.getByText("Step 1 · Decide Which Works to Sell")).toBeOnTheScreen()
    expect(screen.getByLabelText("Step 1 of 3")).toBeOnTheScreen()
    expect(screen.getByText(/We reviewed demand for these works/)).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Start listing"))
    await resolveActiveArtwork(view, {
      internalID: "id-a2",
      artistNames: "Artist A",
      title: "Work A",
    })
    expect(await screen.findByText("Step 2 · Condition & Price")).toBeOnTheScreen()
    expect(screen.getByLabelText("Step 2 of 3")).toBeOnTheScreen()
    // The price section recommends the same range the card shows
    expect(screen.getByText("Estimated Value: US$2,800–3,600")).toBeOnTheScreen()
    expect(screen.getByText("US$2,800–3,600")).toBeOnTheScreen()
    expect(screen.getByText("Confirm Listing Price")).toBeDisabled()
    expect(
      screen.getByText("Do you have a Certificate of Authenticity for the work?")
    ).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole("radio", { name: /^Excellent\./ }))
    await waitFor(() => expect(screen.getByRole("radio", { name: /^Excellent\./ })).toBeChecked())
    expect(screen.getByText("Confirm Listing Price")).toBeDisabled()

    await fireEvent.changeText(screen.getByLabelText("Asking price"), "3200")
    expect(await screen.findByText("US$2,720")).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText("Notes"), "  Small tear at the corner  ")

    await fireEvent.press(screen.getByText("Confirm Listing Price"))
    expect(await resolveSave(view)).toEqual({
      id: "resaleSubmission-id-a2",
      condition: "EXCELLENT",
      notes: "Small tear at the corner",
      hasCertificateOfAuthenticity: false,
      priceListed: "3200",
    })
    await resolveLocationStep(view, {
      internalID: "id-a2",
      artistNames: "Artist A",
      title: "Work A",
    })
    expect(await screen.findByText("Step 3 · Shipping Options")).toBeOnTheScreen()
    expect(screen.getByLabelText("Step 3 of 3")).toBeOnTheScreen()
    expect(screen.getByText("List Artwork")).toBeDisabled()
    // Step 3 selects the default address in an effect, after its first render
    await waitFor(() =>
      expect(
        within(screen.getByTestId("sell-selected-address")).getByText(/^401 Broadway/)
      ).toBeOnTheScreen()
    )

    await fireEvent.press(screen.getByRole("radio", { name: /^Framed\./ }))
    await fireEvent.press(screen.getByRole("radio", { name: /^Courier packs\./ }))
    expect(screen.getByText("List Artwork")).toBeDisabled()

    await fireEvent.press(screen.getByRole("radio", { name: /^Courier needs to collect\./ }))
    // The seller types the number, even when their address has one
    expect(screen.getByLabelText("Mobile number")).toHaveDisplayValue("")
    expect(screen.getByText("List Artwork")).toBeDisabled()

    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "212 555 0199")
    await waitFor(() => expect(screen.getByText("List Artwork")).toBeEnabled())
    await fireEvent.press(screen.getByText("List Artwork"))
    expect(
      await resolveSave(view, "success", {
        // The same record step 3 loaded, now with the step 2 and 3 answers
        id: "submission-id-a2",
        ...resaleSubmissionFor("id-a2"),
        priceListed: { major: 3200, display: "US$3,200" },
        condition: { value: "EXCELLENT" },
        packaging: "FRAMED",
        packer: "COURIER",
        courierHandoff: "COURIER_PICKUP",
      })
    ).toEqual({
      id: "resaleSubmission-id-a2",
      userAddressID: "address-1",
      // PhoneInput adds the dial code once the number is typed
      phoneNumber: "+1 (212) 555-0199",
      packaging: "FRAMED",
      packer: "COURIER",
      courierHandoff: "COURIER_PICKUP",
    })
    expect(await screen.findByText("Your listing is live!")).toBeOnTheScreen()
    expect(screen.getByText("Artist A’s Work A has been submitted for sale.")).toBeOnTheScreen()
    expect(screen.getByText("US$3,200")).toBeOnTheScreen()

    // The summary stays closed until the seller opens it
    expect(screen.queryByText("Pickup location")).not.toBeOnTheScreen()
    await fireEvent.press(screen.getByRole("button", { name: "Your Listing Summary" }))
    const summaryRows = {
      Channel: "Artsy Listing",
      Condition: "Excellent",
      "Asking price": "US$3,200",
      "You’ll receive": "US$2,720",
      Shipping: "Courier needs to collect",
      Packing: "Courier packs",
      Framing: "Framed",
      "Pickup location": "401 Broadway, New York, NY",
    }
    Object.entries(summaryRows).forEach(([label, value]) => {
      expect(screen.getByLabelText(`${label}: ${value}`)).toBeOnTheScreen()
    })

    await fireEvent.press(screen.getByText("Return to My Collection"))
    expect(goBack).toHaveBeenCalledTimes(1)

    // The listing opens once the Sell modal has closed
    await fireEvent.press(screen.getByText("View listing"))
    expect(navigate).not.toHaveBeenCalled()
    jest.mocked(dismissModal).mock.calls.at(-1)?.[0]?.()
    expect(navigate).toHaveBeenCalledWith(
      "/my-collection/resale-submissions/resaleSubmission-id-a2"
    )
  })

  it("shows an error on step 2 when the submission is no longer accepted", async () => {
    const view = await renderSell()
    await fireEvent.press(screen.getByTestId("artworkGridItem-Auction Work"))
    await fireEvent.press(screen.getByText("Verify if sellable"))
    await resolveVerify(view)
    await fireEvent.press(await screen.findByText("Continue"))
    await fireEvent.press(await screen.findByText("Start submission"))

    const artwork = { internalID: "id-b4", artistNames: "Artist C" }
    const resolvers = activeWorkResolvers(artwork)
    await resolveWhenPending(view, "ConditionQuery", {
      ...resolvers,
      ResaleSubmission: () => ({ ...resolvers.ResaleSubmission(), state: "REJECTED" }),
    })

    expect(await screen.findByText("We couldn’t load this work.")).toBeOnTheScreen()
    expect(screen.queryByText("Continue")).not.toBeOnTheScreen()
  })

  it("shows an error on step 3 when the submission is no longer accepted", async () => {
    const view = await renderSell()
    await openAuctionConditionStep(view)
    await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
    await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())
    await fireEvent.press(screen.getByText("Continue"))
    await resolveSave(view)

    const artwork = { internalID: "id-b4", artistNames: "Artist C" }
    const resolvers = activeWorkResolvers(artwork)
    await resolveWhenPending(view, "LocationAndContactQuery", {
      ...resolvers,
      ResaleSubmission: () => ({ ...resolvers.ResaleSubmission(), state: "LISTED" }),
    })

    expect(await screen.findByText("We couldn’t load this work.")).toBeOnTheScreen()
    expect(screen.queryByText("Submit for review")).not.toBeOnTheScreen()
  })

  describe("saving step 2", () => {
    const openPriceStep = async (view: SellView) => {
      await openWorksSummary(view)
      await fireEvent.press(screen.getByText("Start listing"))
      await resolveActiveArtwork(view, { internalID: "id-a2", artistNames: "Artist A" })
      await fireEvent.press(await screen.findByRole("radio", { name: /^Excellent\./ }))
      await fireEvent.changeText(screen.getByLabelText("Asking price"), "3200")
      await waitFor(() => expect(screen.getByText("Confirm Listing Price")).toBeEnabled())
    }

    const expectSaveError = () =>
      waitFor(() =>
        expect(mockShowToast).toHaveBeenCalledWith(
          "We couldn’t save your answers. Please try again.",
          "bottom",
          expect.objectContaining({ backgroundColor: "red100" })
        )
      )

    it("stays on step 2 when the save fails, and saves on the next try", async () => {
      const view = await renderSell()
      await openPriceStep(view)

      await fireEvent.press(screen.getByText("Confirm Listing Price"))
      await resolveSave(view, "failure")
      await expectSaveError()
      expect(screen.getByText("Step 2 · Condition & Price")).toBeOnTheScreen()

      // A loading button ignores presses
      await waitFor(() => expect(screen.getByText("Confirm Listing Price")).toBeVisible())
      await fireEvent.press(screen.getByText("Confirm Listing Price"))
      await resolveSave(view)
      await resolveLocationStep(view, { internalID: "id-a2", artistNames: "Artist A" })
      expect(await screen.findByText("Step 3 · Shipping Options")).toBeOnTheScreen()
    })

    it("stays on step 2 when the request fails", async () => {
      const view = await renderSell()
      await openPriceStep(view)

      await fireEvent.press(screen.getByText("Confirm Listing Price"))
      await waitFor(() =>
        expect(operationNames(view)).toContain("useUpdateResaleSubmissionMutation")
      )
      await view.mockRejectLastOperation(new Error("Network request failed"))

      await expectSaveError()
      expect(screen.getByText("Step 2 · Condition & Price")).toBeOnTheScreen()
    })

    it("saves an auction work’s condition and notes, without a price, before step 3", async () => {
      const view = await renderSell()
      await openAuctionConditionStep(view)

      await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
      await fireEvent.changeText(screen.getByLabelText("Notes"), "Signed on the back")
      await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())
      await fireEvent.press(screen.getByText("Continue"))

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "Signed on the back",
        hasCertificateOfAuthenticity: false,
      })
      await resolveLocationStep(view, { internalID: "id-b4", artistNames: "Artist C" })
      expect(await screen.findByText("Step 3 · Location & Contact")).toBeOnTheScreen()
    })

    it("sends the certificate of authenticity answer for an auction work", async () => {
      const view = await renderSell()
      await openAuctionConditionStep(view)

      expect(
        screen.getByText("Do you have a Certificate of Authenticity for the work?")
      ).toBeOnTheScreen()
      await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
      await fireEvent.press(screen.getByRole("radio", { name: /^No\./ }))
      await waitFor(() => expect(screen.getByRole("radio", { name: /^No\./ })).toBeChecked())
      await fireEvent.press(screen.getByRole("radio", { name: /^Yes\./ }))
      await waitFor(() => expect(screen.getByRole("radio", { name: /^Yes\./ })).toBeChecked())
      expect(screen.getByRole("radio", { name: /^No\./ })).not.toBeChecked()
      await fireEvent.press(screen.getByText("Continue"))

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "",
        hasCertificateOfAuthenticity: true,
      })
    })

    it("keeps Continue disabled until the certificate question is answered", async () => {
      const view = await renderWithRelay(
        activeWorkResolvers(
          { internalID: "id-b4", artistNames: "Artist C" },
          { hasCertificateOfAuthenticity: null }
        ),
        { resaleSubmissionID: "resaleSubmission-id-b4" }
      )

      await fireEvent.press(await screen.findByRole("radio", { name: /^Fair\./ }))
      await waitFor(() => expect(screen.getByRole("radio", { name: /^Fair\./ })).toBeChecked())
      expect(screen.getByText("Continue")).toBeDisabled()

      await fireEvent.press(screen.getByRole("radio", { name: /^No\./ }))
      await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())
      await fireEvent.press(screen.getByText("Continue"))

      expect(await resolveSave(view)).toMatchObject({ hasCertificateOfAuthenticity: false })
    })

    it("keeps Confirm Listing Price disabled until the certificate question is answered", async () => {
      await renderWithRelay(
        activeWorkResolvers(
          { internalID: "id-a2", artistNames: "Artist A" },
          { hasCertificateOfAuthenticity: null }
        ),
        { resaleSubmissionID: "resaleSubmission-id-a2" }
      )

      await fireEvent.press(await screen.findByRole("radio", { name: /^Excellent\./ }))
      await fireEvent.changeText(screen.getByLabelText("Asking price"), "3200")
      await waitFor(() => expect(screen.getByLabelText("Asking price")).toHaveDisplayValue("3,200"))
      expect(screen.getByText("Confirm Listing Price")).toBeDisabled()

      await fireEvent.press(screen.getByRole("radio", { name: /^Yes\./ }))
      await waitFor(() => expect(screen.getByText("Confirm Listing Price")).toBeEnabled())
    })

    it("sends empty notes when the field is blank", async () => {
      const view = await renderSell()
      await openAuctionConditionStep(view)

      await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
      await fireEvent.changeText(screen.getByLabelText("Notes"), "   ")
      await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())
      await fireEvent.press(screen.getByText("Continue"))

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "",
        hasCertificateOfAuthenticity: false,
      })
    })
  })

  describe("saving the condition photos", () => {
    const addPhotos = async (paths: string[]) => {
      jest
        .mocked(showPhotoActionSheet)
        .mockResolvedValue(
          paths.map((path) => ({ path })) as Awaited<ReturnType<typeof showPhotoActionSheet>>
        )
      await fireEvent.press(screen.getByText("Upload photos"))
      await waitFor(() =>
        expect(screen.getAllByTestId("sell-condition-photo")).toHaveLength(paths.length)
      )
    }

    const openStepWithPhotos = async (view: SellView) => {
      await openAuctionConditionStep(view)
      await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
      await addPhotos(["file:///a.jpg", "file:///b.jpg"])
      await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())
    }

    it("uploads the photos and sends their URLs", async () => {
      jest
        .mocked(getConvertedImageUrlFromS3)
        .mockImplementation(async (path) => `https://s3.example.com/${path.split("/").pop()}`)
      const view = await renderSell()
      await openStepWithPhotos(view)

      await fireEvent.press(screen.getByText("Continue"))

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "",
        hasCertificateOfAuthenticity: false,
        externalImageUrls: ["https://s3.example.com/a.jpg", "https://s3.example.com/b.jpg"],
      })
      expect(getConvertedImageUrlFromS3).toHaveBeenCalledWith("file:///a.jpg")
      expect(getConvertedImageUrlFromS3).toHaveBeenCalledWith("file:///b.jpg")
    })

    it("uploads a downscaled copy of each photo, or the original when that fails", async () => {
      jest
        .mocked(prepareImageForUpload)
        .mockResolvedValueOnce("file:///a-small.jpg")
        .mockRejectedValueOnce(new Error("unreadable"))
      jest
        .mocked(getConvertedImageUrlFromS3)
        .mockImplementation(async (path) => `https://s3.example.com/${path.split("/").pop()}`)
      const view = await renderSell()
      await openStepWithPhotos(view)

      await fireEvent.press(screen.getByText("Continue"))

      expect(await resolveSave(view)).toMatchObject({
        externalImageUrls: ["https://s3.example.com/a-small.jpg", "https://s3.example.com/b.jpg"],
      })
    })

    it("stays on step 2 without saving when an upload fails", async () => {
      jest
        .mocked(getConvertedImageUrlFromS3)
        .mockResolvedValueOnce("https://s3.example.com/a.jpg")
        .mockRejectedValueOnce(new Error("Upload failed"))
      const view = await renderSell()
      await openStepWithPhotos(view)

      await fireEvent.press(screen.getByText("Continue"))

      await waitFor(() =>
        expect(mockShowToast).toHaveBeenCalledWith(
          "We couldn’t save your answers. Please try again.",
          "bottom",
          expect.objectContaining({ backgroundColor: "red100" })
        )
      )
      expect(operationNames(view)).not.toContain("useUpdateResaleSubmissionMutation")
      expect(screen.getByText("Step 2 · Condition")).toBeOnTheScreen()
      await resolveWhenPending(
        view,
        "useUpdateResaleSubmissionConditionPhotosQuery",
        activeWorkResolvers({ internalID: "id-b4", artistNames: "Artist C" })
      )
      await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())
      expect(screen.queryByText(/Uploading photos/)).not.toBeOnTheScreen()
    })

    describe("upload progress", () => {
      type Upload = {
        resolve: (url: string) => void
      }

      const holdUploads = () => {
        const uploads: Upload[] = []
        jest.mocked(getConvertedImageUrlFromS3).mockImplementation(
          () =>
            new Promise<string>((resolve) => {
              uploads.push({ resolve })
            })
        )
        return uploads
      }

      const finishUploads = async (uploads: Upload[]) => {
        await act(async () => {
          uploads[0].resolve("https://s3.example.com/a.jpg")
        })
        expect(await screen.findByText("Uploading photos · 1 of 2")).toBeOnTheScreen()
        await act(async () => {
          uploads[1].resolve("https://s3.example.com/b.jpg")
        })
      }

      it("counts the finished photos, then shows Saving… while the save is pending", async () => {
        const uploads = holdUploads()
        const view = await renderSell()
        await openStepWithPhotos(view)
        expect(screen.queryByText(/Uploading photos/)).not.toBeOnTheScreen()

        await fireEvent.press(screen.getByText("Continue"))
        expect(await screen.findByText("Uploading photos · 0 of 2")).toBeOnTheScreen()

        await finishUploads(uploads)
        await waitFor(() =>
          expect(operationNames(view)).toContain("useUpdateResaleSubmissionMutation")
        )
        expect(screen.getByText("Saving…")).toBeOnTheScreen()
        expect(screen.queryByText(/Uploading photos/)).not.toBeOnTheScreen()
      })

      it("hides the progress once the save succeeds", async () => {
        const uploads = holdUploads()
        const view = await renderSell()
        await openStepWithPhotos(view)

        await fireEvent.press(screen.getByText("Continue"))
        await finishUploads(uploads)
        expect(await screen.findByText("Saving…")).toBeOnTheScreen()

        await resolveSave(view)

        await waitFor(() => expect(screen.queryByText("Saving…")).not.toBeOnTheScreen())
        expect(screen.queryByText(/Uploading photos/)).not.toBeOnTheScreen()
      })

      it("hides the progress when the save fails", async () => {
        const uploads = holdUploads()
        const view = await renderSell()
        await openStepWithPhotos(view)

        await fireEvent.press(screen.getByText("Continue"))
        await finishUploads(uploads)
        expect(await screen.findByText("Saving…")).toBeOnTheScreen()

        await resolveSave(view, "failure")

        await waitFor(() => expect(screen.queryByText("Saving…")).not.toBeOnTheScreen())
        expect(mockShowToast).toHaveBeenCalledWith(
          "We couldn’t save your answers. Please try again.",
          "bottom",
          expect.objectContaining({ backgroundColor: "red100" })
        )
      })

      it("shows no progress when the save has no new photos", async () => {
        const view = await renderSell()
        await openAuctionConditionStep(view)
        await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
        await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())

        await fireEvent.press(screen.getByText("Continue"))
        await waitFor(() =>
          expect(operationNames(view)).toContain("useUpdateResaleSubmissionMutation")
        )

        expect(screen.queryByText("Saving…")).not.toBeOnTheScreen()
        expect(screen.queryByText(/Uploading photos/)).not.toBeOnTheScreen()
      })
    })
  })

  describe("saved condition photos", () => {
    const SAVED_PHOTO = { internalID: "image-1", url: "https://images.example.com/saved.jpg" }

    const openStepWithSavedPhotos = async (
      view: SellView,
      conditionPhotos: Array<{ internalID: string; url: string }> = [SAVED_PHOTO],
      submission: { notes?: string } = {}
    ) => {
      await fireEvent.press(screen.getByTestId("artworkGridItem-Auction Work"))
      await fireEvent.press(screen.getByText("Verify if sellable"))
      await resolveVerify(view)
      await fireEvent.press(await screen.findByText("Continue"))
      await fireEvent.press(await screen.findByText("Start submission"))
      const resolvers = activeWorkResolvers({ internalID: "id-b4", artistNames: "Artist C" })
      await resolveWhenPending(view, "ConditionQuery", {
        ...resolvers,
        ResaleSubmission: () => ({
          ...resolvers.ResaleSubmission(),
          conditionPhotos,
          ...submission,
        }),
      })
      await screen.findByText("Step 2 · Condition")
    }

    const pickPhotos = async (paths: string[]) => {
      jest
        .mocked(showPhotoActionSheet)
        .mockResolvedValue(
          paths.map((path) => ({ path })) as Awaited<ReturnType<typeof showPhotoActionSheet>>
        )
      await fireEvent.press(screen.getByText(/^(Upload photos|Add more photos)$/))
    }

    const continueWithFair = async () => {
      await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
      await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())
      await fireEvent.press(screen.getByText("Continue"))
    }

    beforeEach(() => {
      jest
        .mocked(getConvertedImageUrlFromS3)
        .mockImplementation(async (path) => `https://s3.example.com/${path.split("/").pop()}`)
    })

    it("shows the saved photos and uploads only new ones", async () => {
      const view = await renderSell()
      await openStepWithSavedPhotos(view)
      expect(screen.getAllByTestId("sell-condition-photo")).toHaveLength(1)

      await pickPhotos(["file:///new.jpg"])
      await waitFor(() => expect(screen.getAllByTestId("sell-condition-photo")).toHaveLength(2))
      await continueWithFair()

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "",
        hasCertificateOfAuthenticity: false,
        externalImageUrls: ["https://s3.example.com/new.jpg"],
      })
      expect(getConvertedImageUrlFromS3).toHaveBeenCalledTimes(1)
      expect(getConvertedImageUrlFromS3).toHaveBeenCalledWith("file:///new.jpg")
      expect(operationNames(view)).not.toContain("useDeleteResaleSubmissionImageMutation")
    })

    it("deletes a removed saved photo only when the seller continues", async () => {
      const view = await renderSell()
      await openStepWithSavedPhotos(view)

      await fireEvent.press(screen.getByLabelText("Remove photo 1"))
      expect(screen.queryByTestId("sell-condition-photo")).not.toBeOnTheScreen()
      expect(operationNames(view)).not.toContain("useDeleteResaleSubmissionImageMutation")

      await continueWithFair()

      await waitFor(() =>
        expect(view.env.mock.getMostRecentOperation().request.node.operation.name).toBe(
          "useDeleteResaleSubmissionImageMutation"
        )
      )
      expect(view.env.mock.getMostRecentOperation().request.variables.input).toEqual({
        id: "resaleSubmission-id-b4",
        imageID: "image-1",
      })
      await view.mockResolveLastOperation({
        DeleteResaleSubmissionImagePayload: () => ({
          resaleSubmissionOrError: { __typename: "DeleteResaleSubmissionImageSuccess" },
        }),
      })
      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "",
        hasCertificateOfAuthenticity: false,
      })
    })

    it("sends no photo twice after coming back from step 3", async () => {
      const view = await renderSell()
      await openStepWithSavedPhotos(view, [])

      await pickPhotos(["file:///new.jpg"])
      await continueWithFair()
      await waitFor(() =>
        expect(operationNames(view)).toContain("useUpdateResaleSubmissionMutation")
      )
      await view.mockResolveLastOperation({
        UpdateResaleSubmissionPayload: () => ({
          resaleSubmissionOrError: {
            __typename: "UpdateResaleSubmissionSuccess",
            resaleSubmission: {
              id: "submission-id-b4",
              ...resaleSubmissionFor("id-b4"),
              conditionPhotos: [
                { internalID: "image-2", url: "https://images.example.com/new.jpg" },
              ],
            },
          },
        }),
      })
      await resolveLocationStep(view, { internalID: "id-b4", artistNames: "Artist C" })
      await screen.findByText("Step 3 · Location & Contact")

      await fireEvent.press(screen.getByLabelText("Go back"))
      await screen.findByText("Step 2 · Condition")
      expect(screen.getAllByTestId("sell-condition-photo")).toHaveLength(1)
      await fireEvent.press(screen.getByText("Continue"))

      expect(await resolveSave(view)).not.toHaveProperty("externalImageUrls")
      expect(getConvertedImageUrlFromS3).toHaveBeenCalledTimes(1)
    })

    it("reloads the saved photos after a failed save, so a retry uploads only the rest", async () => {
      const view = await renderSell()
      await openStepWithSavedPhotos(view, [])

      await pickPhotos(["file:///a.jpg", "file:///b.jpg"])
      await waitFor(() => expect(screen.getAllByTestId("sell-condition-photo")).toHaveLength(2))
      await continueWithFair()
      await resolveSave(view, "failure")

      // Metaphysics kept the first photo before the save failed
      const resolvers = activeWorkResolvers({ internalID: "id-b4", artistNames: "Artist C" })
      await resolveWhenPending(view, "useUpdateResaleSubmissionConditionPhotosQuery", {
        ...resolvers,
        ResaleSubmission: () => ({
          ...resolvers.ResaleSubmission(),
          conditionPhotos: [{ internalID: "image-a", url: "https://images.example.com/a.jpg" }],
        }),
      })
      expect(mockShowToast).toHaveBeenCalledWith(
        "We couldn’t save your answers. Please try again.",
        "bottom",
        expect.objectContaining({ backgroundColor: "red100" })
      )
      expect(screen.getAllByTestId("sell-condition-photo")).toHaveLength(2)

      jest.mocked(getConvertedImageUrlFromS3).mockClear()
      await fireEvent.press(screen.getByText("Continue"))

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "",
        hasCertificateOfAuthenticity: false,
        externalImageUrls: ["https://s3.example.com/b.jpg"],
      })
      expect(getConvertedImageUrlFromS3).toHaveBeenCalledTimes(1)
    })

    it("reloads the saved photos before the next save when the reload after a failure failed", async () => {
      const view = await renderSell()
      await openStepWithSavedPhotos(view)

      await fireEvent.press(screen.getByLabelText("Remove photo 1"))
      await continueWithFair()
      await waitFor(() =>
        expect(operationNames(view)).toContain("useDeleteResaleSubmissionImageMutation")
      )
      await view.mockRejectLastOperation(new Error("Network request failed"))
      await waitFor(() =>
        expect(operationNames(view)).toContain("useUpdateResaleSubmissionConditionPhotosQuery")
      )
      await view.mockRejectLastOperation(new Error("Network request failed"))
      await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())

      await fireEvent.press(screen.getByText("Continue"))

      // The delete went through after all, so the retry has nothing left to delete
      const resolvers = activeWorkResolvers({ internalID: "id-b4", artistNames: "Artist C" })
      await resolveWhenPending(view, "useUpdateResaleSubmissionConditionPhotosQuery", {
        ...resolvers,
        ResaleSubmission: () => ({ ...resolvers.ResaleSubmission(), conditionPhotos: [] }),
      })
      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "",
        hasCertificateOfAuthenticity: false,
      })
      expect(operationNames(view)).not.toContain("useDeleteResaleSubmissionImageMutation")
    })

    it("waits for every delete before reloading after one fails", async () => {
      const view = await renderSell()
      await openStepWithSavedPhotos(view, [
        SAVED_PHOTO,
        { internalID: "image-2", url: "https://images.example.com/saved-2.jpg" },
      ])

      await fireEvent.press(screen.getByLabelText("Remove photo 2"))
      await fireEvent.press(screen.getByLabelText("Remove photo 1"))
      await continueWithFair()

      const deletes = () =>
        view.env.mock
          .getAllOperations()
          .filter(
            (operation) =>
              operation.request.node.operation.name === "useDeleteResaleSubmissionImageMutation"
          )
      await waitFor(() => expect(deletes()).toHaveLength(2))
      const [first, second] = deletes()

      await act(() => view.env.mock.reject(first, new Error("Network request failed")))
      expect(operationNames(view)).not.toContain("useUpdateResaleSubmissionConditionPhotosQuery")

      await act(() =>
        view.env.mock.resolve(second, {
          data: {
            deleteResaleSubmissionImage: {
              resaleSubmissionOrError: {
                __typename: "DeleteResaleSubmissionImageSuccess",
                resaleSubmission: null,
              },
            },
          },
        })
      )
      await waitFor(() =>
        expect(operationNames(view)).toContain("useUpdateResaleSubmissionConditionPhotosQuery")
      )
    })

    it("locks the photos and the back button while the save runs", async () => {
      jest.mocked(getConvertedImageUrlFromS3).mockImplementation(() => new Promise(() => {}))
      const alertSpy = jest.spyOn(Alert, "alert")
      const view = await renderSell()
      await openStepWithSavedPhotos(view)

      await pickPhotos(["file:///new.jpg"])
      await waitFor(() => expect(screen.getAllByTestId("sell-condition-photo")).toHaveLength(2))
      await continueWithFair()
      expect(await screen.findByText(/Uploading photos/)).toBeOnTheScreen()

      expect(screen.getByLabelText("Remove photo 1")).toBeDisabled()
      expect(screen.getByText("Add more photos")).toBeDisabled()

      await fireEvent.press(screen.getByLabelText("Go back"))
      expect(screen.getByText("Step 2 · Condition")).toBeOnTheScreen()
      expect(alertSpy).not.toHaveBeenCalled()
      expect(operationNames(view)).not.toContain("useUpdateResaleSubmissionMutation")
    })

    it("keeps the saved notes, so saving doesn’t clear them", async () => {
      const view = await renderSell()
      await openStepWithSavedPhotos(view, [], { notes: "Signed on the back" })

      expect(await screen.findByLabelText("Notes")).toHaveDisplayValue("Signed on the back")
      await continueWithFair()

      expect(await resolveSave(view)).toEqual({
        id: "resaleSubmission-id-b4",
        condition: "FAIR",
        notes: "Signed on the back",
        hasCertificateOfAuthenticity: false,
      })
    })

    it("shows the saved answers when step 2 opens again after a save", async () => {
      const alertSpy = jest.spyOn(Alert, "alert")
      const view = await renderSell()
      await openStepWithSavedPhotos(view, [], { notes: "Signed on the back" })

      await fireEvent.changeText(await screen.findByLabelText("Notes"), "Small tear ")
      await continueWithFair()
      await waitFor(() =>
        expect(operationNames(view)).toContain("useUpdateResaleSubmissionMutation")
      )
      await view.mockResolveLastOperation({
        UpdateResaleSubmissionPayload: () => ({
          resaleSubmissionOrError: {
            __typename: "UpdateResaleSubmissionSuccess",
            resaleSubmission: {
              id: "submission-id-b4",
              ...resaleSubmissionFor("id-b4"),
              condition: { value: "FAIR" },
              notes: "Small tear",
            },
          },
        }),
      })
      // Step 3 loads the same submission, so it must hold the saved answers too
      await resolveLocationStep(
        view,
        { internalID: "id-b4", artistNames: "Artist C" },
        { condition: { value: "FAIR" }, notes: "Small tear" }
      )
      await screen.findByText("Step 3 · Location & Contact")

      await fireEvent.press(screen.getByLabelText("Go back"))
      await screen.findByText("Step 2 · Condition")
      // Every answer is saved, so leaving loses nothing and doesn't ask
      await fireEvent.press(screen.getByLabelText("Go back"))
      expect(alertSpy).not.toHaveBeenCalled()

      // Step 2 opens again from the Relay store, which must hold the saved answers
      await fireEvent.press(await screen.findByText("Start submission"))
      expect(await screen.findByLabelText("Notes")).toHaveDisplayValue("Small tear")
      expect(screen.getByRole("radio", { name: /^Fair\./ })).toBeChecked()
    })

    it("leaves step 2 without asking when only saved photos are there", async () => {
      const alertSpy = jest.spyOn(Alert, "alert")
      const view = await renderSell()
      await openStepWithSavedPhotos(view)

      await fireEvent.press(screen.getByLabelText("Go back"))

      expect(await screen.findByText("Start submission")).toBeOnTheScreen()
      expect(alertSpy).not.toHaveBeenCalledWith(
        "Go back to step 1?",
        expect.any(String),
        expect.any(Array)
      )
    })
  })

  it("stays on step 3 when the shipping options can’t be saved", async () => {
    const view = await renderSell()
    await openWorksSummary(view)
    await fireEvent.press(screen.getByText("Start listing"))
    await resolveActiveArtwork(view, { internalID: "id-a2", artistNames: "Artist A" })
    await fireEvent.press(await screen.findByRole("radio", { name: /^Excellent\./ }))
    await fireEvent.changeText(screen.getByLabelText("Asking price"), "3200")
    await waitFor(() => expect(screen.getByText("Confirm Listing Price")).toBeEnabled())
    await fireEvent.press(screen.getByText("Confirm Listing Price"))
    await resolveSave(view)
    await resolveLocationStep(view, { internalID: "id-a2", artistNames: "Artist A" })
    await waitFor(() =>
      expect(
        within(screen.getByTestId("sell-selected-address")).getByText(/^401 Broadway/)
      ).toBeOnTheScreen()
    )

    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "212 555 0100")

    // Each question unlocks once the one before it is answered
    for (const index of [0, 1, 2]) {
      await fireEvent.press(screen.getAllByRole("radio", { name: /^Open to both\./ })[index])
      await waitFor(() =>
        expect(screen.getAllByRole("radio", { name: /^Open to both\./ })[index]).toBeChecked()
      )
    }
    await waitFor(() => expect(screen.getByText("List Artwork")).toBeEnabled())
    await fireEvent.press(screen.getByText("List Artwork"))

    expect(await resolveSave(view, "failure")).toEqual({
      id: "resaleSubmission-id-a2",
      userAddressID: "address-1",
      phoneNumber: "+1 (212) 555-0100",
      packaging: "NO_PREFERENCE",
      packer: "NO_PREFERENCE",
      courierHandoff: "NO_PREFERENCE",
    })
    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        "We couldn’t save your answers. Please try again.",
        "bottom",
        expect.objectContaining({ backgroundColor: "red100" })
      )
    )
    expect(screen.queryByText("Your listing is live!")).not.toBeOnTheScreen()
  })

  it("asks auction works for a condition, then a location and phone number", async () => {
    const view = await renderSell()
    await openAuctionConditionStep(view)

    expect(screen.getByText("Artist C")).toBeOnTheScreen()
    expect(screen.getByText("Continue")).toBeDisabled()

    await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
    await waitFor(() => expect(screen.getByText("Continue")).toBeEnabled())
    await fireEvent.press(screen.getByText("Continue"))
    await resolveSave(view)
    await resolveLocationStep(
      view,
      { internalID: "id-b4", artistNames: "Artist C", title: "Auction Work" },
      {
        condition: { value: "VERY_GOOD" },
        hasCertificateOfAuthenticity: true,
        conditionPhotos: [
          { internalID: "photo-1" },
          { internalID: "photo-2" },
          { internalID: "photo-3" },
        ],
      }
    )
    expect(await screen.findByText("Step 3 · Location & Contact")).toBeOnTheScreen()
    expect(screen.queryByText("How will this be packed?")).not.toBeOnTheScreen()
    await waitFor(() =>
      expect(
        within(screen.getByTestId("sell-selected-address")).getByText(/^401 Broadway/)
      ).toBeOnTheScreen()
    )
    expect(screen.getByLabelText("Mobile number")).toHaveDisplayValue("")

    await fireEvent(screen.getByLabelText("Mobile number"), "blur")
    expect(screen.getByText("Submit for review")).toBeDisabled()
    expect(await screen.findByText("Phone number is required")).toBeOnTheScreen()

    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "212 55")
    expect(await screen.findByText("Please enter a valid phone number.")).toBeOnTheScreen()
    expect(screen.getByText("Submit for review")).toBeDisabled()

    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "212 555 0199")
    await waitFor(() => expect(screen.getByText("Submit for review")).toBeEnabled())
    await fireEvent.press(screen.getByText("Submit for review"))
    expect(await resolveSave(view)).toEqual({
      id: "resaleSubmission-id-b4",
      userAddressID: "address-1",
      phoneNumber: "+1 (212) 555-0199",
    })
    expect(await screen.findByText("Submitted!")).toBeOnTheScreen()
    expect(
      screen.getByText(
        "One of our specialists will review Auction Work and reach out to you directly to discuss next steps."
      )
    ).toBeOnTheScreen()

    // The work stays in view, without the price the specialist sets later
    expect(screen.getAllByText("Artist C")).toHaveLength(2)
    expect(screen.queryByText("US$3,200")).not.toBeOnTheScreen()
    expect(screen.queryByText("Artsy Listing")).not.toBeOnTheScreen()

    expect(screen.queryByText("Reserve")).not.toBeOnTheScreen()
    await fireEvent.press(screen.getByRole("button", { name: "Your submission" }))
    const summaryRows = {
      Channel: "Artnet Auction",
      Condition: "Very Good · 3 photos",
      "Certificate of authenticity": "Yes",
      Location: "401 Broadway, New York, NY",
      Contact: "+1 (212) 555-0199",
      Estimate: "Awaiting specialist review",
      Reserve: "To be agreed with your specialist",
      "Sale date": "To be confirmed",
    }
    Object.entries(summaryRows).forEach(([label, value]) => {
      expect(screen.getByLabelText(`${label}: ${value}`)).toBeOnTheScreen()
    })
    expect(screen.queryByText("Asking price")).not.toBeOnTheScreen()
    expect(screen.queryByText("You’ll receive")).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Return to My Collection"))
    expect(goBack).toHaveBeenCalledTimes(1)

    await fireEvent.press(screen.getByText("View submission"))
    expect(navigate).not.toHaveBeenCalled()
    jest.mocked(dismissModal).mock.calls.at(-1)?.[0]?.()
    expect(navigate).toHaveBeenCalledWith(
      "/my-collection/resale-submissions/resaleSubmission-id-b4"
    )
  })

  it("only closes the Sell flow on “View submission” when it opened from that listing", async () => {
    const artwork = { internalID: "id-b4", artistNames: "Artist C", title: "Auction Work" }
    const view = await renderWithRelay(activeWorkResolvers(artwork), {
      resaleSubmissionID: "resaleSubmission-id-b4",
    })
    await screen.findByText("Step 2 · Condition")
    await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
    await fireEvent.press(screen.getByText("Continue"))
    await resolveSave(view)
    await resolveLocationStep(view, artwork, { condition: { value: "VERY_GOOD" } })
    await screen.findByText("Step 3 · Location & Contact")
    await waitFor(() =>
      expect(
        within(screen.getByTestId("sell-selected-address")).getByText(/^401 Broadway/)
      ).toBeOnTheScreen()
    )
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "212 555 0199")
    await waitFor(() => expect(screen.getByText("Submit for review")).toBeEnabled())
    await fireEvent.press(screen.getByText("Submit for review"))
    await resolveSave(view)
    await screen.findByText("Submitted!")

    await fireEvent.press(screen.getByText("View submission"))
    expect(dismissModal).toHaveBeenCalledTimes(1)
    expect(jest.mocked(dismissModal).mock.calls[0]).toEqual([])
    expect(navigate).not.toHaveBeenCalled()
  })

  it("prefills the phone number saved on the submission", async () => {
    const view = await renderSell()
    await openAuctionConditionStep(view)
    await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
    await fireEvent.press(screen.getByText("Continue"))
    await resolveSave(view)
    await resolveLocationStep(
      view,
      { internalID: "id-b4", artistNames: "Artist C" },
      { phoneNumber: { originalNumber: "+12125550123" } }
    )
    await waitFor(() =>
      expect(
        within(screen.getByTestId("sell-selected-address")).getByText(/^401 Broadway/)
      ).toBeOnTheScreen()
    )

    expect(screen.getByLabelText("Mobile number")).toHaveDisplayValue("(212) 555-0123")
    await fireEvent.press(screen.getByText("Submit for review"))
    expect(await resolveSave(view)).toEqual({
      id: "resaleSubmission-id-b4",
      userAddressID: "address-1",
      phoneNumber: "+12125550123",
    })
  })

  it("starts step 3 from the address saved on the submission", async () => {
    const view = await renderSell()
    await openAuctionConditionStep(view)
    await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
    await fireEvent.press(screen.getByText("Continue"))
    await resolveSave(view)
    await resolveLocationStep(
      view,
      { internalID: "id-b4", artistNames: "Artist C" },
      {
        phoneNumber: { originalNumber: "+12125550123" },
        userAddress: { ...NEW_ADDRESS, addressLine2: null },
      }
    )

    const card = within(await screen.findByTestId("sell-selected-address"))
    expect(card.getByText("1 Main St")).toBeOnTheScreen()
    expect(card.queryByText(/Default address/i)).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Submit for review"))
    expect(await resolveSave(view)).toMatchObject({ userAddressID: "address-2" })
  })

  it("adds an address from step 3 and selects it there", async () => {
    ;(getLocationPredictions as jest.Mock).mockResolvedValue([NEW_PLACE])
    ;(getLocationDetails as jest.Mock).mockResolvedValue({
      ...NEW_PLACE,
      street: "1 Main St",
      city: "Brooklyn",
      stateCode: "NY",
      countryCode: "US",
      postalCode: "11201",
    })
    const view = await renderSell()
    await openAuctionConditionStep(view)
    await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
    await fireEvent.press(screen.getByText("Continue"))
    await resolveSave(view)
    await resolveLocationStep(view, { internalID: "id-b4", artistNames: "Artist C" })
    await screen.findByText("Step 3 · Location & Contact")
    await fireEvent.changeText(screen.getByLabelText("Mobile number"), "212 555 0199")

    await fireEvent.press(screen.getByLabelText("Add new address"))
    expect(await screen.findByText("Add address")).toBeOnTheScreen()
    // The step header has its own close button, so take the modal’s, which renders last
    await fireEvent.press(screen.getAllByLabelText("Close").at(-1)!)
    await waitFor(() => expect(screen.queryByText("Add address")).not.toBeOnTheScreen())
    expect(screen.getByLabelText("Mobile number")).toHaveDisplayValue("(212) 555-0199")

    await fireEvent.press(screen.getByLabelText("Add new address"))
    await screen.findByText("Add address")
    await fireEvent.changeText(screen.getByLabelText("Full name"), "Collector")
    await fireEvent.press(screen.getByTestId("sell-street-address"))
    await fireEvent.changeText(await screen.findByLabelText("Search addresses"), "1 Main")
    await fireEvent.press(await screen.findByText(NEW_PLACE.name))
    expect(screen.getByText("Save Address")).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText("Phone number"), "212 555 0100")
    await waitFor(() => expect(screen.getByText("Save Address")).toBeEnabled())
    await fireEvent.press(screen.getByText("Save Address"))

    await waitFor(() =>
      expect(
        view.env.mock.getMostRecentOperation().request.variables.input.attributes
      ).toMatchObject({ phoneNumber: "+1 (212) 555-0100", phoneNumberCountryCode: "US" })
    )
    await resolveWhenPending(view, "useCreateUserAddressMutation", {
      CreateUserAddressPayload: () => ({
        me: {
          id: "me",
          addressConnection: {
            edges: [{ node: SAVED_ADDRESS }, { node: NEW_ADDRESS }],
          },
        },
        userAddressOrErrors: { __typename: "UserAddress", internalID: NEW_ADDRESS.internalID },
      }),
    })

    await waitFor(() =>
      expect(
        within(screen.getByTestId("sell-selected-address")).getByText(/^1 Main St/)
      ).toBeOnTheScreen()
    )
    expect(screen.queryByText("Add address")).not.toBeOnTheScreen()
    expect(screen.getByLabelText("Mobile number")).toHaveDisplayValue("(212) 555-0199")
  })

  it("goes back from the works summary to the work selection, then leaves the flow", async () => {
    const view = await renderSell()

    await openWorksSummary(view)

    await fireEvent.press(screen.getByLabelText("Go back"))
    expect(await screen.findByText("Verify if sellable")).toBeEnabled()
    expect(dismissModal).not.toHaveBeenCalled()

    await fireEvent.press(screen.getByLabelText("Close"))
    expect(dismissModal).toHaveBeenCalledTimes(1)
  })

  it("handles Android hardware back on the works summary and on later steps", async () => {
    const pressHardwareBack = mockHardwareBack()
    const view = await renderSell()

    await openWorksSummary(view)

    await pressHardwareBack()
    expect(await screen.findByText("Verify if sellable")).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Verify if sellable"))
    await fireEvent.press(await screen.findByText("Continue"))
    await fireEvent.press(await screen.findByText("Start listing"))
    await resolveActiveArtwork(view, { internalID: "id-a2", artistNames: "Artist A" })
    await screen.findByText("Step 2 · Condition & Price")

    await pressHardwareBack()
    expect(await screen.findByText("Start listing")).toBeOnTheScreen()
    expect(dismissModal).not.toHaveBeenCalled()
  })

  it("asks before Android back closes a flow opened on the second step", async () => {
    const alertSpy = jest.spyOn(Alert, "alert")
    const pressHardwareBack = mockHardwareBack()
    await renderWithRelay(activeWorkResolvers({ internalID: "id-a2", artistNames: "Artist A" }), {
      resaleSubmissionID: "resaleSubmission-id-a2",
    })
    await screen.findByText("Step 2 · Condition & Price")

    await pressHardwareBack()

    expect(alertSpy).toHaveBeenCalledWith("Leave this flow?", expect.any(String), expect.any(Array))
    expect(dismissModal).not.toHaveBeenCalled()
  })

  it("asks before going back from step 2 with answers, then clears them", async () => {
    const alertSpy = jest.spyOn(Alert, "alert")
    const pressHardwareBack = mockHardwareBack()
    const view = await renderSell()
    await openAuctionConditionStep(view)

    await fireEvent.press(screen.getByRole("radio", { name: /^Fair\./ }))
    await waitFor(() => expect(screen.getByRole("radio", { name: /^Fair\./ })).toBeChecked())
    await fireEvent.press(screen.getByLabelText("Go back"))

    expect(alertSpy).toHaveBeenCalledWith(
      "Go back to step 1?",
      expect.any(String),
      expect.any(Array)
    )
    const buttons = alertSpy.mock.calls[0][2]!

    await act(() => buttons.find((button) => button.text === "Stay")?.onPress?.())
    expect(screen.getByRole("radio", { name: /^Fair\./ })).toBeChecked()

    await pressHardwareBack()
    expect(alertSpy).toHaveBeenCalledTimes(2)
    expect(alertSpy.mock.calls[1][0]).toBe("Go back to step 1?")
    expect(screen.getByRole("radio", { name: /^Fair\./ })).toBeChecked()

    await act(() => buttons.find((button) => button.text === "Go back")?.onPress?.())
    // The submission is already in the Relay store, so step 2 opens without a new query
    await fireEvent.press(await screen.findByText("Start submission"))

    expect(await screen.findByRole("radio", { name: /^Fair\./ })).not.toBeChecked()
  })

  it("asks for confirmation before closing the flow past the first screen", async () => {
    const alertSpy = jest.spyOn(Alert, "alert")
    const view = await renderSell()

    await openWorksSummary(view)

    await fireEvent.press(screen.getByLabelText("Close"))
    expect(alertSpy).toHaveBeenCalledWith("Leave this flow?", expect.any(String), expect.any(Array))
    expect(dismissModal).not.toHaveBeenCalled()

    const buttons = alertSpy.mock.calls[0][2]!
    buttons.find((button) => button.text === "Leave")?.onPress?.()
    expect(dismissModal).toHaveBeenCalledTimes(1)
  })
})
