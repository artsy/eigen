import { AppModule, ViewOptions } from "app/Navigation/routes"
import { RouteMatcher } from "app/system/navigation/utils/RouteMatcher"
import { GraphQLTaggedNode } from "react-relay"

export const addRoute = (
  route: string,
  module: {
    name: AppModule
    Component: React.ComponentType<any>
    options?: ViewOptions
    Queries?: GraphQLTaggedNode[]
  },
  paramsMapper?: (val: any) => object
) => {
  return new RouteMatcher(route, module.name, paramsMapper)
}
