import { routeScreens } from "app/Navigation/routeScreens"
import { moduleDefinitions } from "app/Navigation/utils/moduleDefinitions"
import { mapValues } from "lodash"
import type { AppModule, ModuleDescriptor } from "app/Navigation/routes"

/**
 * Modules is a record of all the modules in the app
 * The key difference between this and the routes array is that two routes can lead to the same
 * module screen. However modules are all unique
 *
 * This imports every screen. To read a module's options only, use `moduleDefinitions`.
 */
export const modules: Record<AppModule, ModuleDescriptor<AppModule>> = mapValues(
  moduleDefinitions,
  (definition, name) => ({ ...definition, ...routeScreens[name as AppModule] })
)

export const nonTabModules = Object.fromEntries(
  Object.entries(modules).filter(([_, module]) => {
    return (
      // The module should not be a root view for a tab
      !module.options?.isRootViewForTabName &&
      // The module is not an restricted to a specific tab
      !module.options?.onlyShowInTabName
    )
  })
)
