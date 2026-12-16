import { Box, Text, useSpace } from "@artsy/palette-mobile"
import { CaretButton } from "app/Components/Buttons/CaretButton"
import { CityGuideFairEventSectionCard } from "app/Scenes/CityGuide/Components/CityGuideFairEventSectionCard"
import { Fair } from "app/Scenes/CityGuide/utils/types"
// eslint-disable-next-line no-restricted-imports
import { navigate } from "app/system/navigation/navigate"
import { FlatList } from "react-native"

interface Props {
  citySlug: string
  data: Fair[]
}

export const CityGuideFairEventSection: React.FC<Props> = ({ citySlug, data }) => {
  const space = useSpace()

  const viewAllPressed = () => {
    navigate(`/city-fair/${citySlug}`)
  }

  const renderItem = ({ item }: { item: Fair }) => {
    const fair = item
    return (
      <Box pr={1}>
        <CityGuideFairEventSectionCard fair={fair} />
      </Box>
    )
  }

  return (
    <Box backgroundColor="mono100" mb={1}>
      <Box mt={4}>
        <Text variant="lg-display" color="mono0">
          Fairs
        </Text>
      </Box>
      <FlatList
        data={data.filter((fair) => Boolean(fair.image))}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingVertical: space(2) }}
        horizontal
      />
      {data.length > 2 && (
        <Box mb={4}>
          <CaretButton
            onPress={() => viewAllPressed()}
            text={`View all ${data.length} fairs`}
            textColor="mono0"
          />
        </Box>
      )}
    </Box>
  )
}
