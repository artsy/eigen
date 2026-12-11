import { fireEvent, screen } from "@testing-library/react-native"
import { MyCollectionBottomSheetModalSell } from "app/Scenes/MyCollection/Components/MyCollectionBottomSheetModals/MyCollectionBottomSheetModalSell"
import { MyCollectionTabsStoreProvider } from "app/Scenes/MyCollection/State/MyCollectionTabsStore"
import { navigate } from "app/system/navigation/navigate"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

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
  })

  it("opens the sell flow only once the seller agrees to the terms", async () => {
    await renderWithWrappers(<TestRenderer />)

    expect(screen.getByText("Continue")).toBeDisabled()

    await fireEvent.press(screen.getByLabelText("I agree to the terms and conditions"))
    expect(screen.getByText("Continue")).toBeEnabled()

    await fireEvent.press(screen.getByText("Continue"))
    expect(navigate).toHaveBeenCalledWith("/my-collection/sell")
  })
})
