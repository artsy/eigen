import { Flex, ProgressBar, Text } from "@artsy/palette-mobile"

interface SellUploadProgressProps {
  done: number
  total: number
}

export const SellUploadProgress: React.FC<SellUploadProgressProps> = ({ done, total }) => (
  <Flex>
    <Text variant="sm" color="mono60">
      {done < total ? `Uploading photos · ${done} of ${total}` : "Saving…"}
    </Text>
    <ProgressBar progress={(done / total) * 100} />
  </Flex>
)
