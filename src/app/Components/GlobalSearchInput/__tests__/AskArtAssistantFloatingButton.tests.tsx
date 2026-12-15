import { OwnerType } from "@artsy/cohesion"
import { fireEvent, screen } from "@testing-library/react-native"
import { AskArtAssistantFloatingButton } from "app/Components/GlobalSearchInput/AskArtAssistantFloatingButton"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { navigate } from "app/system/navigation/navigate"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { KeyboardController } from "react-native-keyboard-controller"
import { useSharedValue } from "react-native-reanimated"

jest.mock("app/system/navigation/navigate", () => ({
  navigate: jest.fn(),
}))

const TestButton: React.FC<{ query?: string }> = ({ query = "Blue paintings" }) => {
  const isVisible = useSharedValue(true)

  return (
    <AskArtAssistantFloatingButton
      contextScreenOwnerType={OwnerType.home}
      isVisible={isVisible}
      query={query}
    />
  )
}

const pressButton = () =>
  fireEvent.press(screen.getByLabelText("Ask Art Assistant about “Blue paintings”"))

describe("AskArtAssistantFloatingButton", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("shows a short query on the same line as the label", async () => {
    await renderWithWrappers(<TestButton />)

    expect(screen.getByText("Ask Art Assistant about “Blue paintings”")).toBeOnTheScreen()
  })

  it("moves a query of three or more words to its own line", async () => {
    await renderWithWrappers(<TestButton query="Blue paintings with a dog" />)

    expect(screen.getByText("Ask Art Assistant about")).toBeOnTheScreen()
    expect(screen.getByText("“Blue paintings with a dog”")).toBeOnTheScreen()
  })

  it("sends the query to Art Assistant on press", async () => {
    await renderWithWrappers(<TestButton />)

    await pressButton()

    expect(KeyboardController.dismiss).toHaveBeenCalled()
    expect(navigate).toHaveBeenCalledExactlyOnceWith("/art-assistant", {
      passProps: { initialPrompt: "Blue paintings", sendInitialPrompt: true },
    })
  })

  it("opens Art Assistant with the query ready to edit when AREnableAskArtAssistantEditablePrompt is on", async () => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableAskArtAssistantEditablePrompt: true })

    await renderWithWrappers(<TestButton />)

    await pressButton()

    expect(navigate).toHaveBeenCalledExactlyOnceWith("/art-assistant", {
      passProps: { initialPrompt: "Blue paintings", focusComposer: true },
    })
  })

  it("tracks the tap", async () => {
    await renderWithWrappers(<TestButton />)

    await pressButton()

    expect(mockTrackEvent).toHaveBeenCalledExactlyOnceWith({
      action: "tappedArtAssistant",
      context_module: "searchOverlay",
      context_screen_owner_type: "home",
      destination_screen_owner_type: "artAssistant",
      type: "chip",
    })
  })
})
