import { OwnerType } from "@artsy/cohesion"
import { CheckmarkStrokeIcon } from "@artsy/icons/native"
import {
  Box,
  Flex,
  Join,
  Screen,
  Separator,
  Text,
  TextProps,
  useColor,
  useSpace,
} from "@artsy/palette-mobile"
import { WindowModal } from "app/Components/Modals/WindowModal"
import { usePresentedOverlay } from "app/Components/ProgressiveOnboarding/popoverPresentationContext"
import { ACCESSIBLE_DEFAULT_ICON_SIZE } from "app/Components/constants"
import { CityData } from "app/utils/cityGuide/types"
import { useScreenDimensions } from "app/utils/hooks"
import {
  ProvideScreenTracking,
  ProvideScreenTrackingWithCohesionSchema,
  Schema,
} from "app/utils/track"
import { screen } from "app/utils/track/helpers"
import React, { useEffect, useId, useState } from "react"
import { ScrollView, TouchableOpacity, TouchableWithoutFeedback } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

interface Props {
  cities: CityData[]
  showCityPicker: boolean
  setShowCityPicker: (show: boolean) => void
  selectedCity: string
  onSelectCity: (city: CityData) => void
}

const BORDER_RADIUS = 10

export const CityGuideCityPicker: React.FC<Props> = (props) => {
  const [selectedCity, setSelectedCity] = useState<string | null>(props.selectedCity)
  const { size } = useScreenDimensions()
  const color = useColor()
  const space = useSpace()
  const insets = useSafeAreaInsets()
  const { cities } = props

  // A raw react-native Modal: onboarding popovers can't see it unless it registers.
  usePresentedOverlay(`CityGuideCityPicker-${useId()}`, props.showCityPicker)

  const selectCity = (city: CityData) => {
    setSelectedCity(city.name)
    props.onSelectCity(city)
  }

  useEffect(() => {
    if (selectedCity === null) {
      return
    }
  }, [selectedCity])

  const { height: screenHeight } = useScreenDimensions()

  // @TODO: Implement test for this component https://artsyproduct.atlassian.net/browse/LD-562

  return (
    <WindowModal
      fullBleed
      visible={props.showCityPicker}
      onDismiss={() => props.setShowCityPicker(false)}
      onRequestClose={() => props.setShowCityPicker(false)}
      statusBarTranslucent
      animationType="fade"
      transparent
      presentationStyle="overFullScreen"
    >
      <TouchableWithoutFeedback
        accessibilityRole="button"
        onPress={() => props.setShowCityPicker(false)}
      >
        <Flex style={{ flex: 1, backgroundColor: "rgba(0, 0, 0, 0.4)" }}>
          <Screen.SafeAreaSides>
            <Flex
              position="absolute"
              zIndex={1000}
              style={{
                marginTop: insets.top + space(6),
                backgroundColor: color("mono0"),
              }}
              borderRadius={BORDER_RADIUS}
              maxHeight="70%"
              minWidth="90%"
              alignSelf="center"
            >
              <ProvideScreenTracking
                info={{
                  context_screen: Schema.PageNames.CityPicker,
                  context_screen_owner_type: Schema.OwnerEntityTypes.CityGuide,
                }}
              >
                <ProvideScreenTrackingWithCohesionSchema
                  info={screen({ context_screen_owner_type: OwnerType.cityPicker })}
                >
                  <ScrollView contentContainerStyle={{ padding: space(2) }}>
                    <Box>
                      <Text variant="sm" weight="medium">
                        Fairs and Shows by City
                      </Text>
                    </Box>
                    <Join separator={<Separator />}>
                      {cities.map((city, i) => (
                        <Box key={i}>
                          <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => selectCity(city)}
                          >
                            <Flex
                              flexDirection="row"
                              justifyContent="space-between"
                              alignItems="center"
                            >
                              <Text
                                selectable={false}
                                variant={dimensions(screenHeight)[size].cityFontSize}
                                lineHeight={`${dimensions(screenHeight)[size].lineHeight}px`}
                              >
                                {city.name}
                              </Text>
                              {selectedCity === city.name && (
                                <Box mb={2} mt={2}>
                                  <CheckmarkStrokeIcon
                                    width={ACCESSIBLE_DEFAULT_ICON_SIZE}
                                    height={ACCESSIBLE_DEFAULT_ICON_SIZE}
                                  />
                                </Box>
                              )}
                            </Flex>
                          </TouchableOpacity>
                        </Box>
                      ))}
                    </Join>
                  </ScrollView>
                </ProvideScreenTrackingWithCohesionSchema>
              </ProvideScreenTracking>
            </Flex>
          </Screen.SafeAreaSides>
        </Flex>
      </TouchableWithoutFeedback>
    </WindowModal>
  )
}

const dimensions = (
  size: number
): Record<
  string,
  { cityFontSize: TextProps["variant"]; logoFontSize: TextProps["variant"]; lineHeight: number }
> => ({
  small: {
    cityFontSize: "md",
    logoFontSize: "xs",
    lineHeight: size / 14,
  },
  standard: {
    cityFontSize: "lg",
    logoFontSize: "sm",
    lineHeight: size / 12,
  },
  large: {
    cityFontSize: "lg",
    logoFontSize: "sm",
    lineHeight: size / 11,
  },
})
