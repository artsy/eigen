import { Flex, Text } from "@artsy/palette-mobile"
import { ArtistCareerHighlights_artist$key } from "__generated__/ArtistCareerHighlights_artist.graphql"
import {
  ArtistCareerHighlightRecentShows,
  formatList,
} from "app/Components/Artist/ArtistAbout/ArtistCareerHighlightRecentShows"
import { useArtistAboutTracking } from "app/Components/Artist/ArtistAbout/useArtistAboutTracking"
import { Expandable } from "app/Components/Expandable"
import { useEnableArtistStory } from "app/utils/hooks/useEnableArtistStory"
import React from "react"
import { graphql, useFragment } from "react-relay"

interface ArtistCareerHighlightsProps {
  artist: ArtistCareerHighlights_artist$key
}

export const ArtistCareerHighlights: React.FC<ArtistCareerHighlightsProps> = ({ artist }) => {
  const data = useFragment(fragment, artist)
  const { enableArtistStory } = useEnableArtistStory()
  const tracking = useArtistAboutTracking()

  const soloShows = enableArtistStory && (data.soloShows?.totalCount ?? 0) > 0 && data.soloShows
  const fairBooths = enableArtistStory && (data.fairBooths?.totalCount ?? 0) > 0 && data.fairBooths

  if (data.insights.length === 0 && !soloShows && !fairBooths) {
    return null
  }

  const insights =
    !enableArtistStory && data.insights.length > 4
      ? data.insights.slice(data.insights.length / 2, data.insights.length)
      : data.insights

  return (
    <Flex px={2}>
      <Text color="mono60" pb={1}>
        Highlights and Achievements
      </Text>
      {insights.map(({ description, entities, kind, label }, index) => {
        return (
          <Expandable
            label={label}
            key={`expandable-highlight-${index}`}
            onTrack={(expand) => tracking.toggledAccordion({ subject: kind ?? label, expand })}
          >
            <Text color="mono60" my={1}>
              {entities.length > 0 ? formatList(entities) : description}
            </Text>
          </Expandable>
        )
      })}
      {!!soloShows && <ArtistCareerHighlightRecentShows kind="soloShows" shows={soloShows} />}
      {!!fairBooths && <ArtistCareerHighlightRecentShows kind="fairBooths" shows={fairBooths} />}
    </Flex>
  )
}

const fragment = graphql`
  fragment ArtistCareerHighlights_artist on Artist
  @argumentDefinitions(includeShows: { type: "Boolean", defaultValue: false }) {
    insights(excludeBlanks: true) {
      entities
      description
      label
      kind
    }
    soloShows: showsConnection(
      first: 5
      sort: START_AT_DESC
      atAFair: false
      soloShow: true
      isReference: true
      visibleToPublic: false
    ) @include(if: $includeShows) {
      totalCount
      ...ArtistCareerHighlightRecentShows_shows
    }
    fairBooths: showsConnection(
      first: 5
      sort: START_AT_DESC
      atAFair: true
      isReference: true
      visibleToPublic: false
    ) @include(if: $includeShows) {
      totalCount
      ...ArtistCareerHighlightRecentShows_shows
    }
  }
`
