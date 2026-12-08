import { Flex, Separator, Text, Touchable } from "@artsy/palette-mobile"

interface ListingSubmissionRowProps {
  label: string
  value: string
  /** Shows an “Edit” link */
  onEdit?: () => void
  children?: React.ReactNode
}

/** One answer from the seller’s submission */
export const ListingSubmissionRow: React.FC<ListingSubmissionRowProps> = ({
  label,
  value,
  onEdit,
  children,
}) => (
  <Flex>
    <Separator borderColor="mono10" />
    <Flex flexDirection="row" py={1} gap={1}>
      <Flex flex={1}>
        <Text variant="sm" color="mono60">
          {label}
        </Text>
        <Text variant="sm">{value}</Text>
        {children}
      </Flex>

      {!!onEdit && (
        <Touchable accessibilityRole="button" accessibilityLabel={`Edit ${label}`} onPress={onEdit}>
          <Text variant="sm" underline>
            Edit
          </Text>
        </Touchable>
      )}
    </Flex>
  </Flex>
)
