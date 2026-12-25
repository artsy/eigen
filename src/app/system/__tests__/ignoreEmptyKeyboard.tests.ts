import "app/system/ignoreEmptyKeyboard"
import { DeviceEventEmitter, Keyboard, KeyboardEventName } from "react-native"

describe("ignoreEmptyKeyboard", () => {
  const listener = jest.fn()

  const emit = (eventType: KeyboardEventName, height: number) => {
    const subscription = Keyboard.addListener(eventType, listener)
    DeviceEventEmitter.emit(eventType, { endCoordinates: { height, screenY: 466 } })
    subscription.remove()
  }

  beforeEach(() => listener.mockClear())

  it("ignores a keyboard without height", () => {
    emit("keyboardWillShow", 0)
    emit("keyboardDidShow", 0)

    expect(listener).not.toHaveBeenCalled()
  })

  it("passes on a real keyboard", () => {
    emit("keyboardWillShow", 336)

    expect(listener).toHaveBeenCalledWith({ endCoordinates: { height: 336, screenY: 466 } })
  })

  it("always passes on that the keyboard hides", () => {
    emit("keyboardWillHide", 0)
    emit("keyboardDidHide", 0)

    expect(listener).toHaveBeenCalledTimes(2)
  })
})
