import {
  ArtworkListImage,
  ArtworkListImageProps,
} from "app/Components/ArtworkLists/components/ArtworkListImage"
import React from "react"

export const PREVIEW_SIZE = 60

type ArtworkListImagePreviewProps = Omit<ArtworkListImageProps, "size">

export const ArtworkListImagePreview: React.FC<ArtworkListImagePreviewProps> = (props) => {
  return <ArtworkListImage size={PREVIEW_SIZE} withoutBorder {...props} />
}
