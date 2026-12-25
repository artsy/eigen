// react-native's own Keyboard on purpose: it's what the tab bar and palette's Screen listen to
// eslint-disable-next-line no-restricted-imports
import { Keyboard, Platform } from "react-native"

// When a foldable iPhone opens or closes, iOS can announce a keyboard with no height, somewhere in
// the middle of the window, and never hide it again. The tab bar would stay hidden and the page would
// stay shorter for a keyboard that isn't there. See HACKS.md.
if (Platform.OS === "ios") {
  const addListener = Keyboard.addListener.bind(Keyboard)

  Keyboard.addListener = (eventType, listener) =>
    addListener(eventType, (event) => {
      const isShowing = eventType === "keyboardWillShow" || eventType === "keyboardDidShow"

      if (isShowing && event?.endCoordinates?.height === 0) {
        return
      }
      listener(event)
    })
}
