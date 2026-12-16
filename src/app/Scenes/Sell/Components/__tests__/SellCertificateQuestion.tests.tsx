import { fireEvent, screen, waitFor } from "@testing-library/react-native"
import { SellCertificateQuestion } from "app/Scenes/Sell/Components/SellCertificateQuestion"
import { SellConditionStore } from "app/Scenes/Sell/State/SellConditionStore"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

// gorhom unmounts a sheet's content when it closes, but the global mock keeps it mounted
jest.mock("app/Components/BottomSheet/AutomountedBottomSheetModal", () => {
  const { createElement } = jest.requireActual("react")
  const { AutomountedBottomSheetModal } = jest.requireActual(
    "app/Components/BottomSheet/AutomountedBottomSheetModal"
  )
  return {
    AutomountedBottomSheetModal: (props: { visible: boolean }) =>
      props.visible ? createElement(AutomountedBottomSheetModal, props) : null,
  }
})

const renderQuestion = (hasCertificate: boolean | null = null) =>
  renderWithWrappers(
    <SellConditionStore.Provider runtimeModel={{ hasCertificate }}>
      <SellCertificateQuestion />
    </SellConditionStore.Provider>
  )

describe("SellCertificateQuestion", () => {
  it("asks the question with Yes and No options, none checked", async () => {
    await renderQuestion()

    expect(
      screen.getByText("Do you have a Certificate of Authenticity for the work?")
    ).toBeOnTheScreen()
    expect(
      screen.getByText("I have the certificate and will ship it with the work.")
    ).toBeOnTheScreen()
    expect(screen.getByText("I don’t have the certificate.")).toBeOnTheScreen()
    screen.getAllByRole("radio").forEach((option) => expect(option).not.toBeChecked())
  })

  it("checks the answer the user presses", async () => {
    await renderQuestion()

    await fireEvent.press(screen.getByRole("radio", { name: /^Yes\./ }))
    expect(screen.getByRole("radio", { name: /^Yes\./ })).toBeChecked()

    await fireEvent.press(screen.getByRole("radio", { name: /^No\./ }))
    expect(screen.getByRole("radio", { name: /^No\./ })).toBeChecked()
    expect(screen.getByRole("radio", { name: /^Yes\./ })).not.toBeChecked()
  })

  it.each([
    [true, /^Yes\./],
    [false, /^No\./],
  ])("starts with the saved answer %s checked", async (hasCertificate, name) => {
    await renderQuestion(hasCertificate)

    expect(screen.getByRole("radio", { name })).toBeChecked()
  })

  it("explains the certificate in a sheet the user can close", async () => {
    await renderQuestion()
    expect(screen.queryByText(/A Certificate of Authenticity \(COA\)/)).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByLabelText("About the Certificate of Authenticity"))

    expect(
      await screen.findByText(/A Certificate of Authenticity \(COA\) is a document/)
    ).toBeOnTheScreen()
    expect(screen.getByText(/It typically includes the artist’s name/)).toBeOnTheScreen()
    expect(
      screen.getByText(/If you don’t have one, you can still sell the work\./)
    ).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Got it"))
    await waitFor(() =>
      expect(screen.queryByText(/A Certificate of Authenticity \(COA\)/)).not.toBeOnTheScreen()
    )
  })
})
