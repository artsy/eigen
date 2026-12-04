import { Flex, Text } from "@artsy/palette-mobile"
import React from "react"

/** A small blue label. Palette's badge `Pill` is too tall and wide to fit inside an option card. */
export const SellBadge: React.FC<{ children: string }> = ({ children }) => (
  <Flex bg="blue10" borderRadius={15} px={1} py={0.5}>
    <Text variant="xxs" color="blue100">
      {children}
    </Text>
  </Flex>
)
