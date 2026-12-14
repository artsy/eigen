import { fireEvent, screen } from "@testing-library/react-native"
import { MyCollectionBottomSheetModalSell } from "app/Scenes/MyCollection/Components/MyCollectionBottomSheetModals/MyCollectionBottomSheetModalSell"
import { MyCollectionTabsStoreProvider } from "app/Scenes/MyCollection/State/MyCollectionTabsStore"
import { navigate } from "app/system/navigation/navigate"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Alert } from "react-native"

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

  it("opens the sell flow only once the seller agrees to the terms", async () => {
    await renderWithWrappers(<TestRenderer />)

    expect(screen.getByText("Continue")).toBeDisabled()

    await fireEvent.press(screen.getByLabelText("I agree to the terms and conditions"))
    expect(screen.getByText("Continue")).toBeEnabled()

    await fireEvent.press(screen.getByText("Continue"))
    expect(navigate).toHaveBeenCalledWith("/my-collection/sell")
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
