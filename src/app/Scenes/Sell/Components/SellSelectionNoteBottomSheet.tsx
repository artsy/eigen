import { ChevronDownIcon, ChevronUpIcon } from "@artsy/icons/native"
import { Button, Flex, Image, Text, Touchable, useColor, useSpace } from "@artsy/palette-mobile"
import { BottomSheetScrollView } from "@gorhom/bottom-sheet"
import { AutomountedBottomSheetModal } from "app/Components/BottomSheet/AutomountedBottomSheetModal"
import { SelectionCheck } from "app/Components/SelectionCheck/SelectionCheck"
import { useState } from "react"
import { Alert } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

const THUMBNAIL_SIZE = 36
const CHECK_SIZE = 20

export interface SellSelectionWork {
  readonly internalID: string
  readonly artistNames: string | null | undefined
  readonly title: string | null | undefined
  readonly thumbnail: { readonly url: string | null | undefined } | null | undefined
}

interface SellSelectionNoteBottomSheetProps {
  visible: boolean
  sellableWorks: readonly SellSelectionWork[]
  unsellableWorks: readonly SellSelectionWork[]
  selectedWorkIDs: string[]
  onToggleWork: (internalID: string) => void
  onSelectAllWorks: (selected: boolean) => void
  onProceed: () => void
  onDismiss: () => void
}

export const SellSelectionNoteBottomSheet: React.FC<SellSelectionNoteBottomSheetProps> = ({
  visible,
  sellableWorks,
  unsellableWorks,
  selectedWorkIDs,
  onToggleWork,
  onSelectAllWorks,
  onProceed,
  onDismiss,
}) => {
  const { bottom } = useSafeAreaInsets()
  const space = useSpace()
  const color = useColor()
  const [showUnsellable, setShowUnsellable] = useState(false)

  const canProceed = sellableWorks.some((work) => selectedWorkIDs.includes(work.internalID))
  const allSelected =
    sellableWorks.length > 0 &&
    sellableWorks.every((work) => selectedWorkIDs.includes(work.internalID))

  return (
    <AutomountedBottomSheetModal
      sentryName="SellSelectionNoteBottomSheet"
      visible={visible}
      backgroundStyle={{ backgroundColor: color("mono0") }}
      onDismiss={onDismiss}
    >
      <BottomSheetScrollView
        contentContainerStyle={{ paddingHorizontal: space(2), paddingBottom: bottom + space(2) }}
      >
        <Flex pt={2} gap={2}>
          <Text variant="md">We can help with these works today</Text>

          {sellableWorks.length > 0 && (
            <>
              <Text variant="xs" color="mono60">
                We can only support works located in the US right now.{" "}
                <Text variant="xs" weight="medium" color="mono100">
                  Please tick each work below to confirm it is currently located in the US.{" "}
                </Text>
                <Text
                  variant="xs"
                  weight="medium"
                  color="mono100"
                  underline
                  onPress={() => Alert.alert("Not yet implemented")}
                >
                  Learn more
                </Text>
              </Text>

              <Flex gap={1}>
                <Touchable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: allSelected }}
                  accessibilityLabel="Select all"
                  onPress={() => onSelectAllWorks(!allSelected)}
                >
                  <Flex
                    flexDirection="row"
                    alignItems="center"
                    justifyContent="space-between"
                    pb={1}
                    borderBottomWidth={1}
                    borderBottomColor="mono10"
                  >
                    <Text variant="xs" weight="medium">
                      Select all
                    </Text>
                    <SelectionCheck checked={allSelected} size={CHECK_SIZE} />
                  </Flex>
                </Touchable>

                {sellableWorks.map((work) => {
                  const checked = selectedWorkIDs.includes(work.internalID)

                  return (
                    <Touchable
                      key={work.internalID}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      accessibilityLabel={`${work.artistNames}, ${work.title}`}
                      onPress={() => onToggleWork(work.internalID)}
                    >
                      <SellSelectionWorkRow work={work}>
                        <SelectionCheck checked={checked} size={CHECK_SIZE} />
                      </SellSelectionWorkRow>
                    </Touchable>
                  )
                })}
              </Flex>
            </>
          )}

          {unsellableWorks.length > 0 ? (
            <Flex borderWidth={1} borderColor="mono10" borderRadius={4} px={2} py="15px" gap={1}>
              <Touchable
                accessibilityRole="button"
                accessibilityState={{ expanded: showUnsellable }}
                accessibilityLabel="Not able to sell today"
                onPress={() => setShowUnsellable(!showUnsellable)}
              >
                <Flex flexDirection="row" alignItems="center" justifyContent="space-between">
                  <Text variant="xs" weight="medium">
                    Not able to sell today
                  </Text>
                  {showUnsellable ? (
                    <ChevronUpIcon width={16} height={16} />
                  ) : (
                    <ChevronDownIcon width={16} height={16} />
                  )}
                </Flex>
              </Touchable>

              {!!showUnsellable && (
                <>
                  <Text variant="xs" color="mono60">
                    We can’t help with this work yet, but we’re working on it.
                  </Text>

                  {unsellableWorks.map((work) => (
                    <Flex key={work.internalID} opacity={0.5}>
                      <SellSelectionWorkRow work={work} />
                    </Flex>
                  ))}

                  <EligibilityExplanation />
                </>
              )}
            </Flex>
          ) : (
            <EligibilityExplanation />
          )}

          <Button block haptic variant="fillDark" disabled={!canProceed} onPress={onProceed}>
            Proceed to Listing
          </Button>
        </Flex>
      </BottomSheetScrollView>
    </AutomountedBottomSheetModal>
  )
}

const EligibilityExplanation: React.FC = () => (
  <Flex gap={2}>
    <Flex pt={1} gap={0.5}>
      <Text variant="xs" weight="medium">
        Why can’t Artsy help with every work?
      </Text>
      <Text variant="xs" color="mono60">
        We review each work individually against the ways we can sell today. Some works aren’t a
        good fit for these yet, and we’re adding support for more over time.
      </Text>
    </Flex>

    <Flex gap={0.5}>
      <Text variant="xs" weight="medium">
        What can Artsy support?
      </Text>
      <Text variant="xs" color="mono60">
        Unique works valued under US$20,000.
      </Text>
    </Flex>
  </Flex>
)

const SellSelectionWorkRow: React.FC<React.PropsWithChildren<{ work: SellSelectionWork }>> = ({
  work,
  children,
}) => (
  <Flex flexDirection="row" alignItems="center" gap={1}>
    {work.thumbnail?.url ? (
      <Image src={work.thumbnail.url} width={THUMBNAIL_SIZE} height={THUMBNAIL_SIZE} />
    ) : (
      <Flex width={THUMBNAIL_SIZE} height={THUMBNAIL_SIZE} bg="mono10" />
    )}

    <Flex flex={1}>
      <Text variant="xs" numberOfLines={1}>
        {work.artistNames}
      </Text>
      <Text variant="xxs" color="mono60" mt="2px" numberOfLines={1}>
        {work.title}
      </Text>
    </Flex>

    {children}
  </Flex>
)
