import {
  countActiveShowsFilters,
  defaultShowsFilters,
  sortOptionsFor,
} from "app/Scenes/CityGuide/Screens/CityEventList/utils/cityEventListFilters"

describe("cityEventListFilters", () => {
  it("defaults to recommended when ranking is available, soonest otherwise", () => {
    expect(defaultShowsFilters(true)).toEqual({ sort: "FOR_YOU" })
    expect(defaultShowsFilters(false)).toEqual({ sort: "START_AT_ASC" })
  })

  it("only offers recommended sorting when ranking is available", () => {
    expect(sortOptionsFor(true).map((o) => o.value)).toContain("FOR_YOU")
    expect(sortOptionsFor(false).map((o) => o.value)).not.toContain("FOR_YOU")
  })

  it("counts the sort as active only when it differs from the default", () => {
    const defaults = defaultShowsFilters(false)

    expect(countActiveShowsFilters(defaults, defaults)).toBe(0)
    expect(countActiveShowsFilters({ sort: "NAME_ASC" }, defaults)).toBe(1)
  })
})
