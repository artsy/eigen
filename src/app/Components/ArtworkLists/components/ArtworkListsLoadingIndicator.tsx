import { Flex, Spinner } from "@artsy/palette-mobile"

interface ArtworkListsLoadingIndicatorProps {
  visible: boolean
}

export const ArtworkListsLoadingIndicator: React.FC<ArtworkListsLoadingIndicatorProps> = ({
  visible,
}) => {
  if (!visible) {
    return null
  }

  return (
    <Flex my={2} alignItems="center" justifyContent="center">
      <Spinner />
    </Flex>
  )
}
