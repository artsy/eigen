import { Text } from "@artsy/palette-mobile"
import {
  ArtistCareerHighlightRecentShows_shows$data,
  ArtistCareerHighlightRecentShows_shows$key,
} from "__generated__/ArtistCareerHighlightRecentShows_shows.graphql"
import { useArtistAboutTracking } from "app/Components/Artist/ArtistAbout/useArtistAboutTracking"
import { Expandable } from "app/Components/Expandable"
import { extractNodes } from "app/utils/extractNodes"
import { ExtractNodeType } from "app/utils/relayHelpers"
import { compact, uniq } from "lodash"
import React, { useMemo } from "react"
import { graphql, useFragment } from "react-relay"

interface ArtistCareerHighlightRecentShowsProps {
  kind: "soloShows" | "fairBooths"
  shows: ArtistCareerHighlightRecentShows_shows$key
}

export const ArtistCareerHighlightRecentShows: React.FC<ArtistCareerHighlightRecentShowsProps> = ({
  kind,
  shows,
}) => {
  const data = useFragment(fragment, shows)
  const tracking = useArtistAboutTracking()

  const { subject, label, getEntity } = RECENT_SHOWS[kind]
  const entities = useMemo(
    () => uniq(compact(extractNodes(data).map(getEntity))),
    [data, getEntity]
  )

  if (entities.length === 0) {
    return null
  }

  return (
    <Expandable label={label} onTrack={(expand) => tracking.toggledAccordion({ subject, expand })}>
      <Text color="mono60" my={1}>
        {formatList(entities)}
      </Text>
    </Expandable>
  )
}

const RECENT_SHOWS: Record<
  ArtistCareerHighlightRecentShowsProps["kind"],
  {
    subject: string
    label: string
    getEntity: (
      show: ExtractNodeType<ArtistCareerHighlightRecentShows_shows$data>
    ) => string | null | undefined
  }
> = {
  soloShows: {
    subject: "shows",
    label: "Recent solo shows",
    getEntity: (show) => {
      const venue = show.partner?.name ?? show.name
      if (!venue || !show.startYear) return venue

      return `${venue} (${show.startYear})`
    },
  },
  fairBooths: {
    subject: "fair-presentations",
    label: "Recent art fair presentations",
    getEntity: (show) => show.fair?.name ?? show.name,
  },
}

export const formatList = (entities: readonly string[]) => {
  if (entities.length === 0) return ""
  if (entities.length === 1) return entities[0]
  if (entities.length === 2) return entities.join(" and ")
  return entities.slice(0, -1).join(", ") + ", and " + entities[entities.length - 1]
}

const fragment = graphql`
  fragment ArtistCareerHighlightRecentShows_shows on ShowConnection {
    edges {
      node {
        name
        startYear: startAt(format: "YYYY")
        partner {
          ... on Partner {
            name
          }
          ... on ExternalPartner {
            name
          }
        }
        fair {
          name
        }
      }
    }
  }
`
