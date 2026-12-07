import { Button, Flex, Join, RadioButton, Spacer, Text } from "@artsy/palette-mobile"
import { BottomSheetScrollView } from "@gorhom/bottom-sheet"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
import {
  ShowsFilters,
  STATUS_OPTIONS,
  sortOptionsFor,
} from "app/Scenes/CityGuide/Screens/CityEventList/utils/cityEventListFilters"
import { useSafeAreaInsets } from "react-native-safe-area-context"

interface Props {
  visible: boolean
  filters: ShowsFilters
  canRankForYou: boolean
  onChange: (filters: ShowsFilters) => void
  onReset: () => void
  onClose: () => void
}

/** Sort + status for the Current Shows list. Selections apply immediately. */
export const CityShowsFilterSheet: React.FC<Props> = ({
  visible,
  filters,
  canRankForYou,
  onChange,
  onReset,
  onClose,
}) => {
  const { bottom } = useSafeAreaInsets()

  return (
    <AutomountedBottomSheetModal
      sentryName="CityShowsFilterSheet"
      name="CityShowsFilterBottomSheet"
      visible={visible}
      enableDynamicSizing
      onDismiss={onClose}
    >
      <BottomSheetScrollView>
        <Flex p={2}>
          <Text variant="lg-display">Filter</Text>
          <Spacer y={2} />

          <Text variant="sm-display" color="mono60">
            Status
          </Text>
          <Spacer y={1} />
          <Join separator={<Spacer y={2} />}>
            {STATUS_OPTIONS.map((option) => (
              <RadioButton
                key={option.value}
                testID={`city-shows-status-${option.value}`}
                accessibilityState={{ selected: filters.status === option.value }}
                onPress={() => onChange({ ...filters, status: option.value })}
                textVariant="sm-display"
                selected={filters.status === option.value}
                text={option.text}
                block
              />
            ))}
          </Join>

          <Spacer y={4} />

          <Text variant="sm-display" color="mono60">
            Sort By
          </Text>
          <Spacer y={1} />
          <Join separator={<Spacer y={2} />}>
            {sortOptionsFor(canRankForYou).map((option) => (
              <RadioButton
                key={option.value}
                testID={`city-shows-sort-${option.value}`}
                accessibilityState={{ selected: filters.sort === option.value }}
                onPress={() => onChange({ ...filters, sort: option.value })}
                textVariant="sm-display"
                selected={filters.sort === option.value}
                text={option.text}
                block
              />
            ))}
          </Join>

          <Spacer y={4} />

          <Flex flexDirection="row" gap={1}>
            <Flex flex={1}>
              <Button block variant="outline" onPress={onReset} testID="city-shows-filter-reset">
                Reset
              </Button>
            </Flex>
            <Flex flex={1}>
              <Button block onPress={onClose} testID="city-shows-filter-done">
                Done
              </Button>
            </Flex>
          </Flex>
        </Flex>

        <Spacer y={`${bottom}px`} />
      </BottomSheetScrollView>
    </AutomountedBottomSheetModal>
  )
}
