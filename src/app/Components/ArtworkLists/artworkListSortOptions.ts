import { CollectionArtworkSorts } from "__generated__/ArtworkListQuery.graphql"
import { SortOption } from "app/Components/SortByModal/SortByModal"

// The sorts an artwork list screen can request. Each one is cached as a separate
// `ArtworkList_artworks` connection, so store updaters iterate over all of them.
export const SORT_OPTIONS: SortOption[] = [
  { value: "SAVED_AT_DESC", text: "Recently Added" },
  { value: "SAVED_AT_ASC", text: "First Added" },
]

export const DEFAULT_SORT_OPTION = SORT_OPTIONS[0].value as CollectionArtworkSorts
