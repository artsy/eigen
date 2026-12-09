import { PriceDatabaseSearchModel } from "app/Scenes/PriceDatabase/validation"
import { snakeCase } from "lodash"

// Utility method to convert keys of a hash into snake case.
export const paramsToSnakeCase = (params: object) => {
  return Object.entries(params).reduce((acc, [field, value]) => {
    let snakeCased = snakeCase(field)
    if (snakeCased.endsWith("i_ds")) {
      snakeCased = snakeCased.replace("i_ds", "ids")
    } else if (snakeCased.endsWith("i_d")) {
      snakeCased = snakeCased.replace("i_d", "ids")
    }

    return { ...acc, [snakeCased]: value }
  }, {})
}

export const filterSearchFilters = (filters: PriceDatabaseSearchModel, allowedFilters: string[]) =>
  Object.keys(filters)
    .filter((key) => allowedFilters.includes(key))
    .reduce((obj, key) => {
      // @ts-expect-error still needed: type mismatch
      obj[key] = filters[key]
      return obj
    }, {})

export const ALLOWED_FILTERS = ["categories", "sizes"]
