import { useScreenDimensions } from "@artsy/palette-mobile"

export const useArtworkListsColCount = () => {
  const { width } = useScreenDimensions()

  return width > 700 ? 3 : 2
}
