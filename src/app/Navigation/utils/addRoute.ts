import { RouteMatcher } from "app/system/navigation/utils/RouteMatcher"
import type { AppModule, ViewOptions } from "app/Navigation/routes"

export const addRoute = (
  route: string,
  module: {
    name: AppModule
    options?: ViewOptions
  },
  paramsMapper?: (val: any) => object
) => {
  return new RouteMatcher(route, module.name, paramsMapper)
}
