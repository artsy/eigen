import { NavigationState, PartialState } from "@react-navigation/native"
import { internal_navigationRef } from "app/Navigation/Navigation"
import { AppModule } from "app/Navigation/routes"
import { isModalScreen } from "app/Navigation/utils/isModalScreen"
import { modules } from "app/Navigation/utils/modules"

type State = NavigationState | PartialState<NavigationState> | undefined

/**
 * Whether the focused screen is, or sits inside, a route that is always presented modally.
 * Walks the focused routes from the root, so a modal hosting a nested navigator still counts.
 */
export const isCurrentRouteModal = () => {
  const navigation = internal_navigationRef.current

  if (!navigation?.isReady()) {
    return false
  }

  let state: State = navigation.getRootState()

  while (state) {
    const route: (typeof state.routes)[number] | undefined = state.routes[state.index ?? 0]
    if (!route) {
      return false
    }

    const module = modules[route.name as AppModule]
    if (module && isModalScreen(module)) {
      return true
    }

    state = route.state as State
  }

  return false
}
