import { Flex } from "@artsy/palette-mobile"
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet"
import {
  NavigationContainer,
  NavigationIndependentTree,
  useNavigationContainerRef,
} from "@react-navigation/native"
import { createStackNavigator, StackNavigationProp } from "@react-navigation/stack"
import { useNavigationTheme } from "app/Navigation/useNavigationTheme"
import { SellHeader, SellRoute } from "app/Scenes/Sell/Components/SellHeader"
import { Condition } from "app/Scenes/Sell/Screens/Condition"
import { EditListing } from "app/Scenes/Sell/Screens/EditListing"
import { LocationAndContact } from "app/Scenes/Sell/Screens/LocationAndContact"
import { SelectWorks } from "app/Scenes/Sell/Screens/SelectWorks"
import { SellFlowStore } from "app/Scenes/Sell/State/SellFlowStore"
// eslint-disable-next-line no-restricted-imports
import { dismissModal } from "app/system/navigation/navigate"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { refreshMyCollection } from "app/utils/refreshHelpers"
import { useEffect, useState } from "react"

export type SellNavigationRoutes = {
  SelectWorks: { showWorksSummary?: boolean } | undefined
  Condition: undefined
  LocationAndContact: undefined
  EditListing: undefined
}

export type SellNavigationProp = StackNavigationProp<SellNavigationRoutes>

const Stack = createStackNavigator<SellNavigationRoutes>()

interface SellProps {
  /** Opens step 2 for this resale submission, or the edit listing screen when `editing` is set */
  resaleSubmissionID?: string
  editing?: boolean
}

const getInitialRouteName = ({ resaleSubmissionID, editing }: SellProps) => {
  if (!resaleSubmissionID) {
    return "SelectWorks"
  }
  return editing ? "EditListing" : "Condition"
}

/** The /my-collection/resale-submissions/:resaleSubmissionID/edit route */
export const SellEditListing: React.FC<{ resaleSubmissionID: string }> = ({
  resaleSubmissionID,
}) => <Sell resaleSubmissionID={resaleSubmissionID} editing />

export const Sell: React.FC<SellProps> = ({ resaleSubmissionID, editing }) => {
  const enableSell = useFeatureFlag("AREnableSellMyCollectionArtwork")

  // Deep links reach this route without going through the flagged Sell button
  useEffect(() => {
    if (!enableSell) {
      dismissModal()
    }
  }, [enableSell])

  useEffect(() => () => refreshMyCollection(), [])

  if (!enableSell) {
    return null
  }

  return (
    <SellFlowStore.Provider
      runtimeModel={{
        activeResaleSubmissionID: resaleSubmissionID ?? null,
        openedFromListingID: resaleSubmissionID ?? null,
      }}
    >
      <SellNavigator initialRouteName={getInitialRouteName({ resaleSubmissionID, editing })} />
    </SellFlowStore.Provider>
  )
}

const SellNavigator: React.FC<{ initialRouteName: keyof SellNavigationRoutes }> = ({
  initialRouteName,
}) => {
  const navigationRef = useNavigationContainerRef<SellNavigationRoutes>()
  const theme = useNavigationTheme()
  const [currentRoute, setCurrentRoute] = useState<SellRoute>()

  const updateCurrentRoute = () => setCurrentRoute(navigationRef.getCurrentRoute())

  return (
    <NavigationIndependentTree>
      <NavigationContainer
        ref={navigationRef}
        theme={theme}
        onReady={updateCurrentRoute}
        onStateChange={updateCurrentRoute}
      >
        {/* The app-level sheet provider renders behind this native modal */}
        <BottomSheetModalProvider>
          <Flex flex={1} bg="mono0">
            {!!currentRoute && <SellHeader route={currentRoute} navigationRef={navigationRef} />}

            <Stack.Navigator
              initialRouteName={initialRouteName}
              screenOptions={{ headerShown: false }}
            >
              <Stack.Screen name="SelectWorks" component={SelectWorks} />
              <Stack.Screen name="Condition" component={Condition} />
              <Stack.Screen name="LocationAndContact" component={LocationAndContact} />
              <Stack.Screen name="EditListing" component={EditListing} />
            </Stack.Navigator>
          </Flex>
        </BottomSheetModalProvider>
      </NavigationContainer>
    </NavigationIndependentTree>
  )
}
