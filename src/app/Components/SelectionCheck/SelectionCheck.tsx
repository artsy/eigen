import { CheckmarkIcon } from "@artsy/icons/native"
import { Flex } from "@artsy/palette-mobile"

const DEFAULT_SIZE = 24

interface SelectionCheckProps {
  checked: boolean
  size?: number
}

export const SelectionCheck: React.FC<SelectionCheckProps> = ({ checked, size = DEFAULT_SIZE }) => {
  const iconSize = size === DEFAULT_SIZE ? 16 : size * 0.6

  return (
    <Flex
      width={size}
      height={size}
      borderRadius={size / 2}
      borderWidth={1}
      borderColor={checked ? "blue100" : "mono30"}
      bg={checked ? "blue100" : "mono0"}
      alignItems="center"
      justifyContent="center"
    >
      {!!checked && <CheckmarkIcon fill="mono0" width={iconSize} height={iconSize} />}
    </Flex>
  )
}
