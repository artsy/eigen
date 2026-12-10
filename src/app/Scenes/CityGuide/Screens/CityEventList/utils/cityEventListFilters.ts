/**
 * The Current Shows sort. Each value maps onto an argument `City.showsConnection` already
 * accepts, so changing it refetches rather than sorting on the client. Current Shows is always
 * the open (`RUNNING`) shows; "Opening Soon" has its own screen.
 */

/** "FOR_YOU" is not a `ShowSorts` value: it sets `forYou: true`, which ignores `sort`. */
export type ShowsSort = "FOR_YOU" | "START_AT_ASC" | "END_AT_ASC" | "NAME_ASC"

export interface ShowsFilters {
  sort: ShowsSort
}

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
  sort: canRankForYou ? "FOR_YOU" : "START_AT_ASC",
})

export const countActiveShowsFilters = (filters: ShowsFilters, defaults: ShowsFilters) =>
  filters.sort !== defaults.sort ? 1 : 0
