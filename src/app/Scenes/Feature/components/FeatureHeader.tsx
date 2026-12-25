import { Flex, FlexProps, Image, Text, useColor } from "@artsy/palette-mobile"
import { FeatureHeader_feature$data } from "__generated__/FeatureHeader_feature.graphql"
import { Stack } from "app/Components/Stack"
import { useScreenDimensions } from "app/utils/hooks"
import { useMaxHeaderImageHeight } from "app/utils/hooks/useMaxHeaderImageHeight"
import { PlaceholderBox, PlaceholderText } from "app/utils/placeholders"
import { createFragmentContainer, graphql } from "react-relay"
import { FeatureMarkdown } from "./FeatureMarkdown"

// Two lines of the title and the space above them
const TITLE_HEIGHT = 150

const useHeaderLayout = () => {
  const { height, width } = useScreenDimensions()
  const maxImageHeight = useMaxHeaderImageHeight(TITLE_HEIGHT)
  // On a wide page the title goes next to the picture
  const isWide = width > 700

  return {
    isWide,
    imageHeight: isWide ? height * 0.6 : Math.min(width, maxImageHeight),
    imageWidth: isWide ? width / 2 : width,
  }
}

export interface FeatureHeaderProps extends FlexProps {
  feature: FeatureHeader_feature$data
}

export const FeatureHeader: React.FC<FeatureHeaderProps> = ({ feature }) => {
  const { isWide, imageHeight, imageWidth } = useHeaderLayout()
  const color = useColor()

  const image = !!feature.image?.url ? (
    <Image
      src={feature.image?.url}
      width={imageWidth}
      height={imageHeight}
      testID="feature-header-image"
    />
  ) : null
  const title = (
    <Text
      variant="lg-display"
      style={{ fontSize: 42, lineHeight: 50, maxWidth: "80%" }}
      textAlign="center"
    >
      {feature.name}
    </Text>
  )
  const subtitle = !!feature.subheadline && (
    <FeatureMarkdown
      content={feature.subheadline}
      textProps={{ textAlign: "center", variant: "md" }}
    />
  )

  return isWide ? (
    <Flex flexDirection="row" borderBottomWidth={1} borderBottomColor={color("mono100")}>
      <Flex flex={1} alignItems="center" justifyContent="center">
        {image}
      </Flex>
      <Stack px={2} alignItems="center" justifyContent="center" flex={1}>
        {title}
        {subtitle}
      </Stack>
    </Flex>
  ) : (
    <Stack spacing={4} borderBottomWidth={1} borderBottomColor={color("mono100")} pb={4}>
      {image}
      <Stack mx={2} alignItems="center">
        {title}
        {subtitle}
      </Stack>
    </Stack>
  )
}

export const FeatureHeaderFragmentContainer = createFragmentContainer(FeatureHeader, {
  feature: graphql`
    fragment FeatureHeader_feature on Feature {
      name
      subheadline
      image {
        url(version: "source")
      }
    }
  `,
})

export const FeatureHeaderPlaceholder: React.FC<{}> = ({}) => {
  const { isWide, imageHeight } = useHeaderLayout()

  return isWide ? (
    <Flex flexDirection="row" borderBottomWidth={1} borderBottomColor="mono100">
      <PlaceholderBox height={imageHeight} flex={1} />
      <Stack px={2} alignItems="center" justifyContent="center" flex={1}>
        <PlaceholderText width={220} />
        <PlaceholderText width={330} />
      </Stack>
    </Flex>
  ) : (
    <Stack spacing={4} borderBottomWidth={1} borderBottomColor="mono100" pb={4}>
      <PlaceholderBox height={imageHeight} />
      <Stack mx={2} alignItems="center" justifyContent="center" minHeight={140}>
        <PlaceholderText width={220} />
        <PlaceholderText width={330} />
      </Stack>
    </Stack>
  )
}
