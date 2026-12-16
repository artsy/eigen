import { BackButton, Flex, Text, useSpace } from "@artsy/palette-mobile"
import { CommonActions, NavigationContainerRefWithCurrent, Route } from "@react-navigation/native"
import { ICON_HIT_SLOP } from "app/Components/constants"
import { SellBadge } from "app/Scenes/Sell/Components/SellBadge"
import { SellStepper } from "app/Scenes/Sell/Components/SellStepper"
import { SellNavigationRoutes } from "app/Scenes/Sell/Sell"
import { SellFlowStore } from "app/Scenes/Sell/State/SellFlowStore"
import { SELL_STEPS } from "app/Scenes/Sell/sellSteps"
// eslint-disable-next-line no-restricted-imports
import { dismissModal } from "app/system/navigation/navigate"
import { useBackHandler } from "app/utils/hooks/useBackHandler"
import { useCallback } from "react"
import { Alert } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"

export type SellRoute = Route<string, object | undefined>

interface SellHeaderProps {
  route: SellRoute
  navigationRef: NavigationContainerRefWithCurrent<SellNavigationRoutes>
}

export const SellHeader: React.FC<SellHeaderProps> = ({ route, navigationRef }) => {
  const { top } = useSafeAreaInsets()
  const space = useSpace()

  const currentStepIndex = SELL_STEPS.findIndex((step) => step.name === route.name)
  const isWorksSummary =
    route.name === "SelectWorks" &&
    !!(route.params as SellNavigationRoutes["SelectWorks"])?.showWorksSummary
  const isFirstScreen = !isWorksSummary && !navigationRef.canGoBack()
  const isEditing = route.name === "EditListing"
  const editStatus = SellFlowStore.useStoreState((state) => state.editStatus)
  const isMarketplace = SellFlowStore.useStoreState((state) => state.editChannel) === "MARKETPLACE"
  // Only Step 1 holds no answers yet, so it’s the only first screen that closes without asking
  const closesWithoutAsking = isFirstScreen && route.name === "SelectWorks"

  const handleBack = () => {
    if (isWorksSummary) {
      navigationRef.dispatch({
        ...CommonActions.setParams({ showWorksSummary: false }),
        source: route.key,
      })
    } else {
      navigationRef.goBack()
    }
  }

  const handleClose = useCallback(() => {
    if (isEditing) {
      // A save that finishes after the modal closed would pop the screen behind it
      if (editStatus.saving) {
        return
      }
      if (!editStatus.hasChanges) {
        dismissModal()
        return
      }

      Alert.alert(
        "Leave without saving?",
        `Your changes to this ${isMarketplace ? "listing" : "submission"} won’t be saved.`,
        [
          { text: "Keep editing", style: "cancel" },
          { text: "Leave", style: "destructive", onPress: () => dismissModal() },
        ]
      )
      return
    }

    Alert.alert("Leave this flow?", "Your progress on this submission won’t be saved.", [
      { text: "Keep going", style: "cancel" },
      { text: "Leave", style: "destructive", onPress: () => dismissModal() },
    ])
  }, [isEditing, isMarketplace, editStatus])

  // Android back on a first screen skips the inner stack’s beforeRemove and closes the modal
  const handleHardwareBack = useCallback(() => {
    if (!isFirstScreen || closesWithoutAsking) {
      return false
    }

    handleClose()
    return true
  }, [isFirstScreen, closesWithoutAsking, handleClose])

  useBackHandler(handleHardwareBack)

  return (
    <Flex bg="mono0" px={2} pb={1} gap={2} style={{ paddingTop: top + space(1) }}>
      <Flex flexDirection="row" justifyContent="center" alignItems="center" gap={1} px={4}>
        <Text variant="sm-display">
          {isEditing ? (isMarketplace ? "Edit listing" : "Edit submission") : "Sell"}
        </Text>

        {!isEditing && <SellBadge>Beta</SellBadge>}

        {!isFirstScreen && (
          <Flex position="absolute" left={0}>
            <BackButton hitSlop={ICON_HIT_SLOP} onPress={handleBack} />
          </Flex>
        )}

        <Flex position="absolute" right={0}>
          <BackButton
            showX
            hitSlop={ICON_HIT_SLOP}
            onPress={closesWithoutAsking ? () => dismissModal() : handleClose}
          />
        </Flex>
      </Flex>

      {!isEditing && <SellStepper currentStepIndex={currentStepIndex} />}
    </Flex>
  )
}
