import { useScreenDimensions } from "@artsy/palette-mobile"
import { BottomSheetModal } from "@gorhom/bottom-sheet"
import { screen } from "@testing-library/react-native"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Fragment, PropsWithChildren } from "react"
import { Dimensions, StyleProp, Text, View, ViewStyle } from "react-native"
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context"

// Like the real sheet, in the container the sheet gives it, and in a window with a safe area on the right
const mockRender = function (this: BottomSheetModal) {
  const { containerComponent: Container = Fragment, children } = (this as any).props
  const Sheet = ({ style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) => (
    <View testID="sheet" style={style}>
      {children}
    </View>
  )

  return (
    <SafeAreaInsetsContext.Provider value={{ top: 0, right: 84, bottom: 0, left: 10 }}>
      <Container>
        <Sheet />
      </Container>
    </SafeAreaInsetsContext.Provider>
  )
}

describe("AutomountedBottomSheetModal", () => {
  beforeEach(() => {
    jest.spyOn(BottomSheetModal.prototype as any, "render").mockImplementation(mockRender as any)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("stays clear of the window's left and right safe areas", async () => {
    await renderWithWrappers(
      <AutomountedBottomSheetModal visible>
        <Text>Content</Text>
      </AutomountedBottomSheetModal>
    )

    expect(screen.getByText("Content")).toBeOnTheScreen()
    expect(screen.getByTestId("sheet")).toHaveStyle({ marginLeft: 10, marginRight: 84 })
  })

  it("tells its content about the room it really has", async () => {
    const Content = () => {
      const { left, right } = useSafeAreaInsets()
      const { width } = useScreenDimensions()

      return <Text>{`left ${left}, right ${right}, width ${width}`}</Text>
    }

    await renderWithWrappers(
      <AutomountedBottomSheetModal visible>
        <Content />
      </AutomountedBottomSheetModal>
    )

    const width = Dimensions.get("window").width - 10 - 84
    expect(screen.getByText(`left 0, right 0, width ${width}`)).toBeOnTheScreen()
  })

  it("keeps the container it is given", async () => {
    const Overlay = ({ children }: PropsWithChildren) => <View testID="overlay">{children}</View>

    await renderWithWrappers(
      <AutomountedBottomSheetModal visible containerComponent={Overlay}>
        <Text>Content</Text>
      </AutomountedBottomSheetModal>
    )

    expect(screen.getByTestId("overlay")).toBeOnTheScreen()
    expect(screen.getByTestId("sheet")).toHaveStyle({ marginRight: 84 })
  })
})
