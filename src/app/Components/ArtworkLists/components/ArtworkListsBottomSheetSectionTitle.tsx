import { Text, TextProps } from "@artsy/palette-mobile"
import React from "react"

export const ArtworkListsBottomSheetSectionTitle: React.FC<TextProps> = ({ children, ...rest }) => {
  return (
    <Text variant="lg-display" {...rest}>
      {children}
    </Text>
  )
}
