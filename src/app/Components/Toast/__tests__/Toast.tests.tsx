import { Touchable } from "@artsy/palette-mobile"
import { act, fireEvent, screen } from "@testing-library/react-native"
import { TOAST_DURATION_MAP, ToastComponent } from "app/Components/Toast/ToastComponent"
import { useToast } from "app/Components/Toast/toastHook"
import { ToastOptions, ToastPlacement } from "app/Components/Toast/types"
import * as TabBarSide from "app/Navigation/AuthenticatedRoutes/TabBarSideProvider"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { StyleSheet, Text } from "react-native"

const TestRenderer: React.FC<{ toastOptions?: ToastOptions; placement?: ToastPlacement }> = ({
  toastOptions,
  placement = "middle",
}) => {
  const toast = useToast()

  return (
    <Touchable
      accessibilityRole="button"
      onPress={() => toast.show("Consider yourself toasted!", placement, { ...toastOptions })}
    >
      <Text>Some button text</Text>
    </Touchable>
  )
}

describe("Toast", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it("renders a toast when show toast is called", async () => {
    await renderWithWrappers(<TestRenderer />)

    expect(screen.queryByText("Consider yourself toasted!")).not.toBeOnTheScreen()

    const button = screen.getByText("Some button text")
    await fireEvent.press(button)

    expect(screen.getByText("Consider yourself toasted!")).toBeOnTheScreen()
  })

  it("renders a toast with the description when provided", async () => {
    await renderWithWrappers(
      <TestRenderer placement="bottom" toastOptions={{ description: "TOASTED!" }} />
    )
    expect(screen.queryByText("Consider yourself toasted!")).not.toBeOnTheScreen()

    const button = screen.getByText("Some button text")
    await fireEvent.press(button)

    expect(screen.getByText("Consider yourself toasted!")).toBeOnTheScreen()
    expect(screen.getByText("TOASTED!")).toBeOnTheScreen()
  })

  it("Does not clear Toast before duration is reached", async () => {
    const duration = "short"
    await renderWithWrappers(<TestRenderer toastOptions={{ duration }} />)

    const button = screen.getByText("Some button text")
    await fireEvent.press(button)

    expect(screen.getByText("Consider yourself toasted!")).toBeOnTheScreen()
    await act(() => {
      jest.advanceTimersByTime(TOAST_DURATION_MAP[duration] - 1000)
    })

    // expects the toast to still be on the screen
    expect(screen.getByText("Consider yourself toasted!")).toBeOnTheScreen()
  })

  it("Clears Toast when the duration is reached", async () => {
    const duration = "short"
    await renderWithWrappers(<TestRenderer toastOptions={{ duration }} />)

    const button = screen.getByText("Some button text")

    await fireEvent.press(button)

    expect(screen.getByText("Consider yourself toasted!")).toBeOnTheScreen()

    const ANIMATION_DURATION = 500
    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MAP[duration] + ANIMATION_DURATION))

    expect(screen.queryByText("Consider yourself toasted!")).not.toBeOnTheScreen()
  })

  describe("with a tab bar at a side", () => {
    beforeEach(() => {
      jest.spyOn(TabBarSide, "useTabBarSideInsets").mockReturnValue({ left: 84, right: 20 })
    })

    afterEach(() => {
      jest.restoreAllMocks()
    })

    const getToast = () => {
      let toast = screen.getByText("Consider yourself toasted!")

      while (StyleSheet.flatten(toast.props.style)?.position !== "absolute" && toast.parent) {
        toast = toast.parent
      }

      return toast
    }

    it("stays clear of it", async () => {
      await renderWithWrappers(<TestRenderer placement="bottom" />)
      await fireEvent.press(screen.getByText("Some button text"))

      expect(getToast()).toHaveStyle({ left: 94, right: 30 })
    })

    it("doesn't leave the room again inside of a screen, which is already clear of it", async () => {
      await renderWithWrappers(
        <ToastComponent
          id={1}
          positionIndex={0}
          placement="top"
          message="Consider yourself toasted!"
        />
      )

      expect(getToast()).toHaveStyle({ left: 10, right: 10 })
    })
  })
})
