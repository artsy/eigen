import { Flex, Separator, Text } from "@artsy/palette-mobile"

interface ListingSubmissionRowProps {
  label: string
  value: string
  children?: React.ReactNode
}

/** One answer from the seller’s submission */
export const ListingSubmissionRow: React.FC<ListingSubmissionRowProps> = ({
  label,
  value,
  children,
}) => (
  <Flex>
    <Separator borderColor="mono10" />
    <Flex py={1}>
      <Text variant="xs" color="mono60">
        {label}
      </Text>
      <Text variant="xs">{value}</Text>
      {children}
    </Flex>
  </Flex>
)
