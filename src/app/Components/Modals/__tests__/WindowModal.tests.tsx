import { Screen } from "@artsy/palette-mobile"
import { screen } from "@testing-library/react-native"
import { WindowModal } from "app/Components/Modals/WindowModal"
import { useScreenDimensions } from "app/utils/hooks"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Dimensions, Text } from "react-native"

jest.unmock("app/utils/hooks")

// a window with a safe area on the right
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context")
  const insets = { top: 0, right: 84, bottom: 0, left: 0 }

  return {
    ...actual,
    SafeAreaProvider: ({ children }: React.PropsWithChildren) => (
      <actual.SafeAreaInsetsContext.Provider value={insets}>
        {children}
      </actual.SafeAreaInsetsContext.Provider>
    ),
  }
})

describe("WindowModal", () => {
  const windowWidth = Dimensions.get("window").width

  const Content = () => {
    const { width, safeAreaInsets } = useScreenDimensions()
    return <Text>{`width ${width}, right ${safeAreaInsets.right}`}</Text>
  }

  it("keeps its content clear of the sides, once", async () => {
    await renderWithWrappers(
      <Screen.SafeAreaSides>
        <WindowModal>
          <Content />
        </WindowModal>
      </Screen.SafeAreaSides>
    )

    expect(screen.getByText(`width ${windowWidth - 84}, right 0`)).toBeOnTheScreen()
  })

  it("gives full bleed content the whole window", async () => {
    await renderWithWrappers(
      <Screen.SafeAreaSides>
        <WindowModal fullBleed>
          <Content />
        </WindowModal>
      </Screen.SafeAreaSides>
    )

    expect(screen.getByText(`width ${windowWidth}, right 84`)).toBeOnTheScreen()
  })
})
