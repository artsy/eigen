import {
  countActiveShowsFilters,
  defaultShowsFilters,
  sortOptionsFor,
} from "app/Scenes/CityGuide/Screens/CityEventList/utils/cityEventListFilters"

describe("cityEventListFilters", () => {
  it("defaults to recommended when ranking is available, soonest otherwise", () => {
    expect(defaultShowsFilters(true)).toEqual({ status: "RUNNING", sort: "FOR_YOU" })
    expect(defaultShowsFilters(false)).toEqual({ status: "RUNNING", sort: "START_AT_ASC" })
  })

  it("only offers recommended sorting when ranking is available", () => {
    expect(sortOptionsFor(true).map((o) => o.value)).toContain("FOR_YOU")
    expect(sortOptionsFor(false).map((o) => o.value)).not.toContain("FOR_YOU")
  })

  it("counts the filters that differ from the defaults", () => {
    const defaults = defaultShowsFilters(false)

    expect(countActiveShowsFilters(defaults, defaults)).toBe(0)
    expect(countActiveShowsFilters({ ...defaults, status: "UPCOMING" }, defaults)).toBe(1)
    expect(countActiveShowsFilters({ status: "UPCOMING", sort: "NAME_ASC" }, defaults)).toBe(2)
  })
})
