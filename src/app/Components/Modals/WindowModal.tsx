import { Flex, Screen, ScreenDimensionsProvider } from "@artsy/palette-mobile"
import { Modal, ModalProps } from "react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"

interface WindowModalProps extends ModalProps {
  /** For content that goes from edge to edge, like a picture */
  fullBleed?: boolean
}

/**
 * A modal covers the whole window, not just the screen that opens it. So what's inside gets the
 * window's own size and safe areas, and stays clear of the ones on the left and right.
 *
 * Use `useSafeAreaInsets()` inside, not the native `SafeAreaView`: on iOS that one can make the modal
 * keep the insets of its very first layout, which is not always as wide as the window.
 */
export const WindowModal: React.FC<WindowModalProps> = ({ children, fullBleed, ...modalProps }) => (
  <Modal {...modalProps}>
    <Flex flex={1} backgroundColor={fullBleed ? undefined : "mono0"}>
      <SafeAreaProvider>
        <ScreenDimensionsProvider>
          {fullBleed ? (
            children
          ) : (
            <Screen.SafeAreaSides overflow="hidden">{children}</Screen.SafeAreaSides>
          )}
        </ScreenDimensionsProvider>
      </SafeAreaProvider>
    </Flex>
  </Modal>
)
