import { useScreenDimensions } from "@artsy/palette-mobile"
import { FragmentRefs } from "relay-runtime"

/** Up to this width a grid has two columns, above it there is room for three */
const MAX_WIDTH_TWO_COLUMNS = 700

export const getNumColumnsMasonry = (width: number) => {
  return width > MAX_WIDTH_TWO_COLUMNS ? 3 : 2
}

/**
 * How many columns an artwork grid has in the window as it is now. The number changes when the
 * window does (folding, turning, resizing), so don't keep it outside of a component.
 * Pass `gridWidth` for a grid that has less room than the whole window.
 */
export const useNumColumnsMasonry = (gridWidth?: number) => {
  const { width } = useScreenDimensions()

  return getNumColumnsMasonry(gridWidth ?? width)
}

export const ON_END_REACHED_THRESHOLD_MASONRY = 1.2

export const MASONRY_LIST_PAGE_SIZE = 10

export interface MasonryArtworkItem {
  readonly id: string
  readonly internalID?: string | null
  readonly image:
    | {
        readonly aspectRatio: number
      }
    | null
    | undefined
  readonly slug: string
  readonly " $fragmentSpreads": FragmentRefs<"ArtworkGridItem_artwork">
}

export const getColumnIndex = (index: number, numColumns: number) => {
  return index % numColumns
}
