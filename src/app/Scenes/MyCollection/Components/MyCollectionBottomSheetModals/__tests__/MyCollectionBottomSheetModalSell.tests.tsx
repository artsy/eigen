import { act, fireEvent, screen } from "@testing-library/react-native"
import { MyCollectionBottomSheetModalSell } from "app/Scenes/MyCollection/Components/MyCollectionBottomSheetModals/MyCollectionBottomSheetModalSell"
import { MyCollectionTabsStoreProvider } from "app/Scenes/MyCollection/State/MyCollectionTabsStore"
import { navigate } from "app/system/navigation/navigate"
import { getMockRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Alert } from "react-native"
import { MockPayloadGenerator } from "relay-test-utils"

describe("MyCollectionBottomSheetModalSell", () => {
  const TestRenderer = () => (
    <MyCollectionTabsStoreProvider injections={{ view: "Sell" }}>
      <MyCollectionBottomSheetModalSell isVisible />
    </MyCollectionTabsStoreProvider>
  )

  it("introduces the beta", async () => {
    await renderWithWrappers(<TestRenderer />)

    expect(screen.getByText("This is a new feature")).toBeOnTheScreen()
    expect(screen.getByText(/This program is in beta/)).toBeOnTheScreen()
    expect(
      screen.getByText(/Eligible works will be reviewed by our auction team\./)
    ).toBeOnTheScreen()
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  const env = () => getMockRelayEnvironment()

  const resolveOperation = async (name: string, hasAcceptedResaleTerms: boolean) => {
    await act(() => {
      env().mock.resolveMostRecentOperation((operation) => {
        expect(operation.request.node.operation.name).toBe(name)
        return MockPayloadGenerator.generate(operation, {
          Me: () => ({ hasAcceptedResaleTerms }),
        })
      })
    })
  }

  const resolveTermsQuery = (hasAcceptedResaleTerms: boolean) =>
    resolveOperation("MyCollectionBottomSheetModalSellQuery", hasAcceptedResaleTerms)

  const agreeAndContinue = async () => {
    await fireEvent.press(screen.getByLabelText("I agree to the terms and conditions"))
    await fireEvent.press(screen.getByText("Continue"))
  }

  describe("a seller who hasn’t accepted the terms", () => {
    it("keeps Continue disabled until they agree", async () => {
      await renderWithWrappers(<TestRenderer />)
      await resolveTermsQuery(false)

      expect(screen.getByRole("checkbox")).not.toBeChecked()
      expect(screen.getByText("Continue")).toBeDisabled()

      await fireEvent.press(screen.getByLabelText("I agree to the terms and conditions"))
      expect(screen.getByText("Continue")).toBeEnabled()
    })

    it("saves the agreement, then opens the sell flow", async () => {
      await renderWithWrappers(<TestRenderer />)
      await resolveTermsQuery(false)

      await agreeAndContinue()

      const mutation = env().mock.getMostRecentOperation()
      expect(mutation.request.node.operation.name).toBe(
        "MyCollectionBottomSheetModalSellAcceptTermsMutation"
      )
      expect(mutation.request.variables).toEqual({ input: { acceptedResaleTerms: true } })
      expect(navigate).not.toHaveBeenCalled()

      await resolveOperation("MyCollectionBottomSheetModalSellAcceptTermsMutation", true)

      expect(navigate).toHaveBeenCalledWith("/my-collection/sell")
    })

    it("stays on the sheet when the save fails, and lets them retry", async () => {
      await renderWithWrappers(<TestRenderer />)
      await resolveTermsQuery(false)

      await agreeAndContinue()
      await act(() => env().mock.rejectMostRecentOperation(new Error("Network error")))

      expect(navigate).not.toHaveBeenCalled()
      expect(
        screen.getByText("We couldn’t save your agreement. Please try again.")
      ).toBeOnTheScreen()
      expect(screen.getByRole("checkbox")).toBeChecked()

      await fireEvent.press(screen.getByText("Continue"))
      await resolveOperation("MyCollectionBottomSheetModalSellAcceptTermsMutation", true)

      expect(navigate).toHaveBeenCalledWith("/my-collection/sell")
    })

    it("stays on the sheet when the response doesn’t show the agreement as saved", async () => {
      await renderWithWrappers(<TestRenderer />)
      await resolveTermsQuery(false)

      await agreeAndContinue()
      await resolveOperation("MyCollectionBottomSheetModalSellAcceptTermsMutation", false)

      expect(navigate).not.toHaveBeenCalled()
      expect(
        screen.getByText("We couldn’t save your agreement. Please try again.")
      ).toBeOnTheScreen()
    })

    it("saves the agreement when the terms check hasn’t come back", async () => {
      await renderWithWrappers(<TestRenderer />)

      await agreeAndContinue()

      expect(env().mock.getMostRecentOperation().request.node.operation.name).toBe(
        "MyCollectionBottomSheetModalSellAcceptTermsMutation"
      )
    })
  })

  describe("a seller who has already accepted the terms", () => {
    it("shows the box ticked and opens the sell flow without saving again", async () => {
      await renderWithWrappers(<TestRenderer />)
      await resolveTermsQuery(true)

      expect(screen.getByRole("checkbox")).toBeChecked()
      expect(screen.getByText("Continue")).toBeEnabled()

      await fireEvent.press(screen.getByText("Continue"))

      expect(navigate).toHaveBeenCalledWith("/my-collection/sell")
      expect(env().mock.getAllOperations()).toHaveLength(0)
    })
  })

  describe("terms and conditions link", () => {
    beforeEach(() => {
      jest.spyOn(Alert, "alert").mockImplementation(() => undefined)
    })

    afterEach(() => {
      jest.restoreAllMocks()
    })

    it("shows an alert without ticking the checkbox", async () => {
      await renderWithWrappers(<TestRenderer />)

      await fireEvent.press(screen.getByText("terms and conditions"))

      expect(Alert.alert).toHaveBeenCalledWith("Not yet implemented")
      expect(screen.getByRole("checkbox")).not.toBeChecked()
      expect(screen.getByText("Continue")).toBeDisabled()
    })

    it("still ticks the checkbox when the rest of the label is pressed", async () => {
      await renderWithWrappers(<TestRenderer />)

      await fireEvent.press(screen.getByText(/I agree to the/))

      expect(Alert.alert).not.toHaveBeenCalled()
      expect(screen.getByRole("checkbox")).toBeChecked()
    })
  })
})
