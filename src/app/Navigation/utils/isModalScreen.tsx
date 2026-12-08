import type { RouteDefinition } from "app/Navigation/routes"

export const isModalScreen = (module: RouteDefinition) => {
  return !!module.options?.alwaysPresentModally
}
