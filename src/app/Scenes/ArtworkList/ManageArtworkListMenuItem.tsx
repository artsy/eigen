import { Flex, Text, Touchable } from "@artsy/palette-mobile"
import React from "react"

interface ManageArtworkListMenuProps {
  label: string
  onPress: () => void
}

export const ManageArtworkListMenuItem: React.FC<ManageArtworkListMenuProps> = ({ label, onPress }) => {
  return (
    <Touchable accessibilityRole="button" onPress={onPress}>
      <Flex py={1}>
        <Text variant="sm-display">{label}</Text>
      </Flex>
    </Touchable>
  )
}
