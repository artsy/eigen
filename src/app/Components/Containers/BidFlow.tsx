import { Flex, Screen } from "@artsy/palette-mobile"
import { BidFlowContextProvider } from "app/Components/Bidding/Context/BidFlowContextProvider"
import { TimeOffsetProvider } from "app/Components/Bidding/Context/TimeOffsetProvider"
import {
  BiddingNavigationStackParams,
  BiddingNavigator,
} from "app/Navigation/AuthenticatedRoutes/BiddingNavigator"

// Bottom safe-area insets are applied per screen (via useSafeAreaInsets), not here: a
// SafeAreaView edges={["bottom"]} wrapper is position-aware and resolves to 0 inside this
// iOS modal while still applying the nav-bar inset under Android edge-to-edge, which would
// double the gap on the screens that already self-inset.
export const BidFlow: React.FC<BiddingNavigationStackParams["SelectMaxBid"]> = (props) => {
  return (
    <Screen>
      <Flex flex={1}>
        <BidFlowContextProvider>
          <TimeOffsetProvider>
            <BiddingNavigator initialRouteName="SelectMaxBid" {...props} />
          </TimeOffsetProvider>
        </BidFlowContextProvider>
      </Flex>
    </Screen>
  )
}
