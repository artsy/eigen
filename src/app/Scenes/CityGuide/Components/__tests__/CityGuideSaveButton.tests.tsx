import { fireEvent, screen } from "@testing-library/react-native"
import { CityGuideSaveButton } from "app/Scenes/CityGuide/Components/CityGuideSaveButton"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import Haptic from "react-native-haptic-feedback"

jest.mock("react-native-haptic-feedback", () => ({
  trigger: jest.fn(),
}))

// Wrap the filled bookmark in a host view we can query, so the test can tell which icon rendered.
jest.mock("@artsy/icons/native", () => {
  const { View } = require("react-native")
  const actual = jest.requireActual("@artsy/icons/native")

  return {
    ...actual,
    BookmarkFillIcon: (props: any) => (
      <View testID="mock-bookmark-fill-icon">
        <actual.BookmarkFillIcon {...props} />
      </View>
    ),
  }
})

describe("CityGuideSaveButton", () => {
  it("renders the add icon when not saved", async () => {
    await renderWithWrappers(<CityGuideSaveButton isSaved={false} onPress={jest.fn()} />)

    expect(screen.getByTestId("city-guide-save-button-add-icon")).toBeTruthy()
    expect(screen.queryByTestId("city-guide-save-button-check-icon")).toBeNull()
  })

  it("renders the check icon when saved", async () => {
    await renderWithWrappers(<CityGuideSaveButton isSaved onPress={jest.fn()} />)

    expect(screen.getByTestId("city-guide-save-button-check-icon")).toBeTruthy()
    expect(screen.queryByTestId("city-guide-save-button-add-icon")).toBeNull()
  })

  it("renders a filled bookmark when saved", async () => {
    await renderWithWrappers(<CityGuideSaveButton isSaved onPress={jest.fn()} />)

    expect(screen.getByTestId("mock-bookmark-fill-icon")).toBeOnTheScreen()
  })

  it("renders an outlined bookmark, not the filled one, when not saved", async () => {
    await renderWithWrappers(<CityGuideSaveButton isSaved={false} onPress={jest.fn()} />)

    expect(screen.getByTestId("city-guide-save-button-add-icon")).toBeOnTheScreen()
    expect(screen.queryByTestId("mock-bookmark-fill-icon")).not.toBeOnTheScreen()
  })

  it("calls onPress when tapped", async () => {
    const onPress = jest.fn()
    await renderWithWrappers(<CityGuideSaveButton isSaved={false} onPress={onPress} />)

    await fireEvent.press(screen.getByTestId("city-guide-save-button"))

    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it("shows the check icon while pressed", async () => {
    await renderWithWrappers(<CityGuideSaveButton isSaved={false} onPress={jest.fn()} />)

    await fireEvent(screen.getByTestId("city-guide-save-button"), "pressIn")

    expect(screen.getByTestId("city-guide-save-button-check-icon")).toBeTruthy()
    expect(screen.queryByTestId("city-guide-save-button-add-icon")).toBeNull()

    await fireEvent(screen.getByTestId("city-guide-save-button"), "pressOut")

    expect(screen.getByTestId("city-guide-save-button-add-icon")).toBeTruthy()
  })

  it("triggers a light haptic when tapped", async () => {
    await renderWithWrappers(<CityGuideSaveButton isSaved={false} onPress={jest.fn()} />)

    await fireEvent.press(screen.getByTestId("city-guide-save-button"))

    expect(Haptic.trigger).toHaveBeenCalledWith("impactLight")
  })

  it("does not call onPress while saving", async () => {
    const onPress = jest.fn()
    await renderWithWrappers(<CityGuideSaveButton isSaved={false} onPress={onPress} isSaving />)

    await fireEvent.press(screen.getByTestId("city-guide-save-button"))

    expect(onPress).not.toHaveBeenCalled()
  })

  it("exposes its saved state for accessibility", async () => {
    await renderWithWrappers(<CityGuideSaveButton isSaved onPress={jest.fn()} />)

    expect(screen.getByTestId("city-guide-save-button")).toHaveProp(
      "accessibilityState",
      expect.objectContaining({ selected: true })
    )
  })
})
