import {
  BucketResults,
  SavedOptions,
} from "app/Scenes/CityGuide/utils/bucketCityResults"
import { cityTabs } from "app/Scenes/CityGuide/utils/cityTabs"
import {
  convertCityToGeoJSON,
  fairToGeoCityFairs,
  showsToGeoCityShow,
} from "app/Scenes/CityGuide/utils/convertCityToGeoJSON"
import { FeatureCollections, Show } from "app/Scenes/CityGuide/utils/types"

export const buildFeatureCollections = (
  newBucketResults: BucketResults,
  /** Must match what the buckets were built with, so the saved pin icon agrees with the filter. */
  savedOptions: SavedOptions = {}
): FeatureCollections => {
  const newFeatureCollections: FeatureCollections = {}

  cityTabs.forEach((tab) => {
    const newShows = tab.getShows(newBucketResults)
    const newFairs = tab.getFairs(newBucketResults)
    const showData = showsToGeoCityShow(newShows, savedOptions)
    const fairData = fairToGeoCityFairs(newFairs)
    const data = showData.concat(fairData as any as Show[])
    const geoJSONFeature = convertCityToGeoJSON(data)

    newFeatureCollections[tab.id] = {
      featureCollection: geoJSONFeature,
      filter: tab.id,
    }
  })

  return newFeatureCollections
}
