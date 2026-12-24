import { BellStrokeIcon } from "@artsy/icons/native"
import {
  Box,
  Button,
  Flex,
  Separator,
  SpacingUnit,
  SpacingUnitsTheme,
  Text,
  useColor,
} from "@artsy/palette-mobile"
import { ProgressiveOnboardingAlertFinish } from "app/Components/ProgressiveOnboarding/ProgressiveOnboardingAlertFinish"
import { useState } from "react"
import { Pressable } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { ResponsiveValue } from "styled-system"

export interface ArtworkFilterApplyButtonProps {
  buttonText?: string
  onCreateAlertPress?: () => void
  onPress: () => void
  shouldShowCreateAlertButton?: boolean
  pb?: ResponsiveValue<SpacingUnit, SpacingUnitsTheme>
  progressiveOnboardingEnabled?: boolean
}

interface Button {
  label: string
  icon?: React.ReactNode
  onPress: () => void
}

const InnerButton: React.FC<Button> = (props) => {
  const { label, icon, onPress } = props
  const [isPressed, setIsPressed] = useState(false)

  return (
    <Pressable
      accessibilityRole="button"
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      onPress={onPress}
      style={{ flex: 1 }}
    >
      <Box flex={1} flexDirection="row" alignItems="center" justifyContent="center">
        {icon}
        <Text
          variant="xs"
          color="mono0"
          lineHeight="14px"
          style={{ textDecorationLine: isPressed ? "underline" : "none" }}
        >
          {label}
        </Text>
      </Box>
    </Pressable>
  )
}

export const ArtworkFilterApplyButton: React.FC<ArtworkFilterApplyButtonProps> = (props) => {
  const {
    buttonText,
    shouldShowCreateAlertButton,
    onCreateAlertPress,
    onPress,
    pb = 4,
    progressiveOnboardingEnabled,
  } = props
  const color = useColor()
  const { bottom: bottomInset } = useSafeAreaInsets()

  if (onCreateAlertPress) {
    return (
      <Box
        style={{
          shadowColor: color("mono100"),
          shadowOffset: {
            width: 0,
            height: 7,
          },
          shadowOpacity: 0.1,
          shadowRadius: 12,
          elevation: 12,
          backgroundColor: color("mono0"),
          // the bottom inset in almost all > X apple devices is somewhere around 35px. This is
          // a hack to make sure that the button is displayed 40px above the bottom of the screen.
          paddingBottom: bottomInset - 15,
        }}
      >
        <Box p={2} backgroundColor="mono0">
          <Box
            height={50}
            borderRadius={50}
            px={1}
            backgroundColor="mono100"
            flexDirection="row"
            alignItems="center"
          >
            {!!shouldShowCreateAlertButton && !!progressiveOnboardingEnabled && (
              <>
                <Flex flex={1} flexDirection="row" height={50} justifyContent="center">
                  <ProgressiveOnboardingAlertFinish>
                    <InnerButton
                      label="Create Alert"
                      icon={<BellStrokeIcon fill="mono0" width="15px" height="15px" mr={1} />}
                      onPress={onCreateAlertPress}
                    />
                  </ProgressiveOnboardingAlertFinish>
                </Flex>

                <Box width="1" height={20} backgroundColor="mono0" mx={1} />
              </>
            )}
            {!!shouldShowCreateAlertButton && !progressiveOnboardingEnabled && (
              <>
                <InnerButton
                  label="Create Alert"
                  icon={<BellStrokeIcon fill="mono0" width="15px" height="15px" mr={1} />}
                  onPress={onCreateAlertPress}
                />
                <Box width="1" height={20} backgroundColor="mono0" mx={1} />
              </>
            )}
            <InnerButton label="Show Results" onPress={onPress} />
          </Box>
        </Box>
      </Box>
    )
  }

  return (
    <>
      <Separator my={0} />
      <Box p={2} pb={pb}>
        <Button
          onPress={onPress}
          block
          width={100}
          variant="fillDark"
          size="large"
          testID="artwork-filter-apply-button"
        >
          {buttonText ?? "Show results"}
        </Button>
      </Box>
    </>
  )
}
