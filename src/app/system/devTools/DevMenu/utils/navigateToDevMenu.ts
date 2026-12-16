import { internal_navigationRef } from "app/Navigation/navigationRef"

export const navigateToDevMenu = () => {
  internal_navigationRef.current?.navigate("DevMenu")
}
