import { Flex, Image, Text, useScreenDimensions } from "@artsy/palette-mobile"
import { FairHeader_fair$key } from "__generated__/FairHeader_fair.graphql"
import { useMaxHeaderImageHeight } from "app/utils/hooks/useMaxHeaderImageHeight"
import { graphql, useFragment } from "react-relay"
import { FairTimingFragmentContainer as FairTiming } from "./FairTiming"

// The name, the dates and how long the fair is still open
const FAIR_TEXT_HEIGHT = 130

interface FairHeaderProps {
  fair: FairHeader_fair$key
}

export const FairHeader: React.FC<FairHeaderProps> = ({ fair }) => {
  const data = useFragment(fragment, fair)
  const { width } = useScreenDimensions()
  const maxImageHeight = useMaxHeaderImageHeight(FAIR_TEXT_HEIGHT)

  if (!data) {
    return null
  }

  const profileImageUrl = data.profile?.icon?.imageUrl

  return (
    <Flex pointerEvents="none">
      {!!data.image ? (
        <Flex alignItems="center" justifyContent="center">
          <Image
            width={width}
            height={Math.min(width / data.image.aspectRatio, maxImageHeight)}
            src={data.image.imageUrl ?? ""}
            testID="fair-header-image"
          />
          {!!profileImageUrl && (
            <Flex
              alignItems="center"
              justifyContent="center"
              bg="mono0"
              width={80}
              height={60}
              px={1}
              position="absolute"
              bottom={0}
              left={2}
            >
              <Image width={60} height={40} src={profileImageUrl} testID="fair-profile-image" />
            </Flex>
          )}
        </Flex>
      ) : null}
      <Flex px={2} pointerEvents="none">
        <Text variant="lg-display" pt={2} pb={data.isEvergreen ? 0 : 2}>
          {data.name}
        </Text>
        {data.isEvergreen ? (
          <Text variant="sm" pb={2} color="mono60">
            {data.tagline}
          </Text>
        ) : (
          <FairTiming fair={data} />
        )}
      </Flex>
    </Flex>
  )
}

const fragment = graphql`
  fragment FairHeader_fair on Fair {
    name
    slug
    profile {
      icon {
        imageUrl: url(version: "small")
      }
    }
    image {
      imageUrl: url(version: "large_rectangle")
      aspectRatio
    }
    isEvergreen
    tagline
    ...FairTiming_fair
  }
`
