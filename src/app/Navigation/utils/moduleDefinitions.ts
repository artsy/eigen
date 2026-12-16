import { AppModule, RouteDefinition, routes } from "app/Navigation/routes"
import { uniqBy } from "lodash"

/**
 * The route definition of every module, without its screen. Use this rather than `modules` when
 * only a module's options are needed (e.g. in `navigate`), so the caller doesn't import every
 * screen in the app.
 */
export const moduleDefinitions: Record<AppModule, RouteDefinition<AppModule>> = uniqBy(
  routes,
  "name"
).reduce((acc, value) => ({ ...acc, [value.name]: value }), {} as any)
