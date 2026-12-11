import { Flex, FlexProps, Text } from "@artsy/palette-mobile"
import { getSellChannelName } from "app/utils/sellChannels"

/** The sales channel, eg “Artsy Listing”. Renders nothing for a channel the app doesn’t know. */
export const ListingChannelChip: React.FC<{ channel: string | null | undefined } & FlexProps> = ({
  channel,
  ...flexProps
}) => {
  const name = getSellChannelName(channel)

  if (!name) {
    return null
  }

  return (
    <Flex flexDirection="row" {...flexProps}>
      <Flex bg="mono5" borderRadius={50} px={1} py={0.5}>
        <Text variant="xxs">{name}</Text>
      </Flex>
    </Flex>
  )
}
