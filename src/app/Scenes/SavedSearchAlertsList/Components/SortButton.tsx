import { Text, Touchable, TouchableProps } from "@artsy/palette-mobile"
import React from "react"

export const SortButton: React.FC<TouchableProps> = (props) => {
  return (
    <Touchable {...props}>
      <Text>Sort By</Text>
    </Touchable>
  )
}
