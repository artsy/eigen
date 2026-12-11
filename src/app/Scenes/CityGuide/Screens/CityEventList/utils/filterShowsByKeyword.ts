import { Show } from "app/Scenes/CityGuide/utils/types"
import { normalizeText } from "app/utils/normalizeText"

/**
 * Client-side keyword match over the shows already fetched. Every whitespace-separated term has
 * to appear in the show or partner name (case and diacritics ignored), in any order.
 */
export const filterShowsByKeyword = (shows: readonly Show[], keyword: string): readonly Show[] => {
  const terms = normalizeText(keyword).split(/\s+/).filter(Boolean)

  if (terms.length === 0) {
    return shows
  }

  return shows.filter((show) => {
    const haystack = normalizeText(`${show.name ?? ""} ${show.partner?.name ?? ""}`, false)

    return terms.every((term) => haystack.includes(term))
  })
}
