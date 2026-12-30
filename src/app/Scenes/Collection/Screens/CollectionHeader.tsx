import { Box, Text } from "@artsy/palette-mobile"
import { CollectionHeader_collection$key } from "__generated__/CollectionHeader_collection.graphql"
import { ReadMore } from "app/Components/ReadMore"
import { Schema } from "app/utils/track"
import { isTablet } from "react-native-device-info"
import { graphql, useFragment } from "react-relay"

interface CollectionHeaderProps {
  collection: CollectionHeader_collection$key
}

export const CollectionHeader: React.FC<CollectionHeaderProps> = ({ collection }) => {
  const data = useFragment(fragment, collection)

  const { title, descriptionMarkdown } = data

  return (
    <>
      <Box mb={2} pointerEvents="none">
        <Text variant="lg-display" mx={2}>
          {title}
        </Text>
      </Box>
      {!!descriptionMarkdown && (
        <Box mx={2} my={0.5} accessibilityLabel="Read more">
          <ReadMore
            content={descriptionMarkdown}
            maxChars={isTablet() ? 300 : 250} // truncate at 300 characters on iPads and 250 on all other devices
            contextModule={Schema.ContextModules.CollectionDescription}
            trackingFlow={Schema.Flow.AboutTheCollection}
            textStyle="sans"
          />
        </Box>
      )}
    </>
  )
}

const fragment = graphql`
  fragment CollectionHeader_collection on MarketingCollection {
    title
    descriptionMarkdown
  }
`
