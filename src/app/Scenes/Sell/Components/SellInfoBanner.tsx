import { InfoIcon } from "@artsy/icons/native"
import { Flex, Text } from "@artsy/palette-mobile"

interface SellInfoBannerProps {
  children: string
  /** An underlined link at the end of the text, eg “Learn more” */
  linkText?: string
  onLinkPress?: () => void
}

/** The blue info box Figma uses for guidance in the Sell flow */
export const SellInfoBanner: React.FC<SellInfoBannerProps> = ({
  children,
  linkText,
  onLinkPress,
}) => (
  <Flex flexDirection="row" gap={1} p={1} bg="blue10" borderRadius={4}>
    <Flex pt="2px">
      <InfoIcon width={12} height={12} fill="blue150" />
    </Flex>
    <Text variant="xxs" color="blue150" style={{ flex: 1, lineHeight: 16 }}>
      {children}
      {!!linkText && (
        <>
          {" "}
          <Text
            variant="xxs"
            weight="medium"
            color="blue150"
            underline
            accessibilityRole="link"
            onPress={onLinkPress}
          >
            {linkText}
          </Text>
        </>
      )}
    </Text>
  </Flex>
)
