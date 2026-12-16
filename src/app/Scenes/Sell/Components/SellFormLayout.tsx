import { Box, Button, ButtonProps, Flex, useSpace } from "@artsy/palette-mobile"
import { KeyboardAwareForm } from "app/utils/keyboard/KeyboardAwareForm"
import { useState } from "react"
import {
  KeyboardController,
  useReanimatedKeyboardAnimation,
} from "react-native-keyboard-controller"
import Animated, { useAnimatedStyle } from "react-native-reanimated"
import { useSafeAreaInsets } from "react-native-safe-area-context"

// palette draws a disabled fillSuccess button in its enabled blue, so fade it as Figma does
export const fadedWhenDisabled = (variant: ButtonProps["variant"], disabled: boolean) => ({
  opacity: variant === "fillSuccess" && disabled ? 0.4 : 1,
})

interface SellFormLayoutProps {
  buttonLabel: string
  buttonDisabled: boolean
  buttonLoading?: boolean
  onButtonPress: () => void
  buttonVariant?: ButtonProps["variant"]
  /** Shown above the button */
  footerContent?: React.ReactNode
}

export const SellFormLayout: React.FC<React.PropsWithChildren<SellFormLayoutProps>> = ({
  buttonLabel,
  buttonDisabled,
  buttonLoading,
  onButtonPress,
  buttonVariant = "fillDark",
  footerContent,
  children,
}) => {
  const { bottom } = useSafeAreaInsets()
  const space = useSpace()
  const [stickyFooterHeight, setStickyFooterHeight] = useState(0)
  const keyboard = useReanimatedKeyboardAnimation()

  // Like KeyboardStickyView, but never below its resting place. Gboard's toolbar for hardware
  // keyboards is shorter than the bottom inset and would push the footer under the nav bar.
  const stickyFooterStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: Math.min(0, keyboard.height.get() + keyboard.progress.get() * bottom) },
    ],
  }))

  return (
    <Flex flex={1} bg="mono0">
      <KeyboardAwareForm
        // The sticky footer covers the bottom of the form, so keep the focused input above it
        bottomOffset={stickyFooterHeight}
        contentContainerStyle={{ paddingBottom: space(2) }}
      >
        {children}
      </KeyboardAwareForm>

      <Animated.View
        style={stickyFooterStyle}
        onLayout={(event) => setStickyFooterHeight(event.nativeEvent.layout.height)}
      >
        <Box px={2} pt={2} bg="mono0" style={{ paddingBottom: bottom + space(2) }}>
          {!!footerContent && <Flex pb={2}>{footerContent}</Flex>}
          <Flex style={fadedWhenDisabled(buttonVariant, buttonDisabled)}>
            <Button
              // palette animates the colour through setNativeProps, which misses updates in an iOS modal
              key={String(buttonDisabled)}
              block
              haptic
              variant={buttonVariant}
              disabled={buttonDisabled}
              loading={buttonLoading}
              onPress={() => {
                // An open keyboard would cover the sheet that confirms the last step
                KeyboardController.dismiss()
                onButtonPress()
              }}
            >
              {buttonLabel}
            </Button>
          </Flex>
        </Box>
      </Animated.View>
    </Flex>
  )
}
