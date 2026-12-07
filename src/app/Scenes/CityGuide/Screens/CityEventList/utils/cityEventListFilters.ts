/**
 * The Current Shows filters. Each value maps straight onto an argument `City.showsConnection`
 * already accepts, so changing one refetches rather than filtering on the client.
 */
export type ShowsStatusFilter = "RUNNING" | "UPCOMING"

/** "FOR_YOU" is not a `ShowSorts` value: it sets `forYou: true`, which ignores `sort`. */
export type ShowsSort = "FOR_YOU" | "START_AT_ASC" | "END_AT_ASC" | "NAME_ASC"

export interface ShowsFilters {
  status: ShowsStatusFilter
  sort: ShowsSort
}

export const STATUS_OPTIONS: { value: ShowsStatusFilter; text: string }[] = [
  { value: "RUNNING", text: "Open" },
  { value: "UPCOMING", text: "Opening Soon" },
]

export const SORT_OPTIONS: { value: ShowsSort; text: string }[] = [
  { value: "FOR_YOU", text: "Recommended for You" },
  { value: "START_AT_ASC", text: "Opening Soonest" },
  { value: "END_AT_ASC", text: "Closing Soonest" },
  { value: "NAME_ASC", text: "Name (A–Z)" },
]

/** Ranking needs the taste vector, so "Recommended for You" is only offered when available. */
export const sortOptionsFor = (canRankForYou: boolean) =>
  SORT_OPTIONS.filter((option) => canRankForYou || option.value !== "FOR_YOU")

export const defaultShowsFilters = (canRankForYou: boolean): ShowsFilters => ({
  status: "RUNNING",
  sort: canRankForYou ? "FOR_YOU" : "START_AT_ASC",
})

export const countActiveShowsFilters = (filters: ShowsFilters, defaults: ShowsFilters) =>
  (filters.status !== defaults.status ? 1 : 0) + (filters.sort !== defaults.sort ? 1 : 0)
