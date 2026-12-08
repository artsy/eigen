import { ActionType, OwnerType, Screen } from "@artsy/cohesion"
import type { BottomTabType } from "app/Scenes/BottomTabs/BottomTabType"

export const tabsTracks = {
  tabScreenView: (tab: BottomTabType): Screen => {
    let tabScreen = OwnerType.home
    switch (tab) {
      case "home":
        tabScreen = OwnerType.home
        break
      case "inbox":
        tabScreen = OwnerType.inbox
        break
      case "profile":
        tabScreen = OwnerType.profile
        break
      case "search":
        tabScreen = OwnerType.search
        break
      case "favorites":
        /**
         * Make sure tabScreen matches the default activeTab in FavoritesContextStore
         */
        tabScreen = OwnerType.favoritesSaves
        break
    }

    return {
      context_screen_owner_type: tabScreen,
      action: ActionType.screen,
    }
  },
}
