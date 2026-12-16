import { Flex, Spacer } from "@artsy/palette-mobile"
import { MyCollectionLegacy_me$data } from "__generated__/MyCollectionLegacy_me.graphql"
import { ArtworksFiltersStore } from "app/Components/ArtworkFilter/ArtworkFilterStore"
import { FilteredArtworkGridZeroState } from "app/Components/ArtworkGrids/FilteredArtworkGridZeroState"
import { InfiniteScrollMyCollectionArtworksGridContainer } from "app/Components/ArtworkGrids/InfiniteScrollArtworksGrid"
import { MyCollectionArtworksKeywordStore } from "app/Scenes/MyCollection/Components/MyCollectionArtworksKeywordStore"
import { cleanLocalImages } from "app/utils/LocalImageStore"
import { extractNodes } from "app/utils/extractNodes"
import { useEffect } from "react"
import { RelayPaginationProp, graphql } from "react-relay"
import { MyCollectionArtworkEdge } from "./MyCollectionLegacy"
import { localSortAndFilterArtworks } from "./utils/localArtworkSortAndFilter"

interface MyCollectionArtworksProps {
  me: MyCollectionLegacy_me$data
  relay: RelayPaginationProp
}

export const MyCollectionArtworks: React.FC<MyCollectionArtworksProps> = ({ me, relay }) => {
  const query = MyCollectionArtworksKeywordStore.useStoreState((state) => state.keyword)

  const appliedFiltersState = ArtworksFiltersStore.useStoreState((state) => state.appliedFilters)
  const filterOptions = ArtworksFiltersStore.useStoreState((state) => state.filterOptions)

  const artworks = extractNodes(me?.myCollectionConnection)

  const filteredArtworks = localSortAndFilterArtworks(
    artworks as any,
    appliedFiltersState,
    filterOptions,
    query
  )

  useEffect(() => {
    cleanLocalImages()
  }, [])

  if (!me.myCollectionConnection) {
    console.warn("Something went wrong, me.myCollectionConnection failed to load")
    return null
  }

  return (
    <Flex px={2}>
      {filteredArtworks.length > 0 ? (
        <InfiniteScrollMyCollectionArtworksGridContainer
          myCollectionConnection={me.myCollectionConnection}
          hasMore={relay.hasMore}
          loadMore={relay.loadMore}
          localSortAndFilterArtworks={(artworks: MyCollectionArtworkEdge[]) =>
            localSortAndFilterArtworks(artworks, appliedFiltersState, filterOptions, query)
          }
        />
      ) : (
        <Flex py={6} px={2}>
          <FilteredArtworkGridZeroState hideClearButton />
        </Flex>
      )}

      {filteredArtworks.length > 0 && <Spacer y={2} />}
    </Flex>
  )
}

/**
 * * IMPORTANT *
 *
 * The following shared artwork fields are needed for sorting and filtering artworks locally
 *
 * When adding new filters this fragment needs to be updated.
 */
export const MyCollectionFilterPropsFragment = graphql`
  fragment MyCollectionArtworksLegacy_filterProps on Artwork {
    title
    slug
    id
    artistNames
    medium
    mediumType {
      name
    }
    attributionClass {
      name
    }
    artist {
      internalID
      name
    }
    pricePaid {
      minor
    }
    sizeBucket
    width
    height
    date
    marketPriceInsights {
      demandRank
    }
  }
`
