import { Flex, Text } from "@artsy/palette-mobile"

const DOT_SIZE = 10
const CONNECTOR_HEIGHT = 15

export interface ListingProgressStep {
  label: string
  /** Shown on the right, eg “In progress” */
  note?: string
}

interface ListingProgressProps {
  steps: ListingProgressStep[]
  /** The step the listing is on. Steps before it are done. */
  currentIndex: number
}

export const ListingProgress: React.FC<ListingProgressProps> = ({ steps, currentIndex }) => (
  <Flex gap={1}>
    <Text variant="sm-display">Progress</Text>

    <Flex>
      {steps.map((step, index) => {
        const done = index < currentIndex
        const current = index === currentIndex
        const isLast = index === steps.length - 1

        return (
          <Flex
            key={step.label}
            flexDirection="row"
            gap={1}
            accessible
            accessibilityLabel={[
              step.label,
              done ? "done" : current ? "current step" : "to do",
              step.note,
            ]
              .filter(Boolean)
              .join(", ")}
          >
            <Flex alignItems="center" width={DOT_SIZE} pt={0.5}>
              <Flex
                width={DOT_SIZE}
                height={DOT_SIZE}
                borderRadius={DOT_SIZE / 2}
                borderWidth={1}
                borderColor={done || current ? "blue100" : "mono30"}
                bg={done ? "blue100" : "mono0"}
              />
              {!isLast && (
                <Flex
                  width={1}
                  height={CONNECTOR_HEIGHT}
                  mt={0.5}
                  bg={done ? "blue100" : "mono10"}
                />
              )}
            </Flex>

            <Flex flex={1} flexDirection="row" justifyContent="space-between">
              <Text
                variant="xs"
                color={done || current ? "mono100" : "mono60"}
                weight={current ? "medium" : "regular"}
              >
                {step.label}
              </Text>
              {!!step.note && (
                <Text variant="xs" color="mono60">
                  {step.note}
                </Text>
              )}
            </Flex>
          </Flex>
        )
      })}
    </Flex>
  </Flex>
)
