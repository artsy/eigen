import { isSavedShow, SavedOptions } from "app/Scenes/CityGuide/utils/bucketCityResults"
import type { Fair, Show } from "app/Scenes/CityGuide/utils/types"

// Here is a sample GeoJSON document
// {
//   "type": "FeatureCollection",
//     "features": [
//       {
//         "type": "Feature",
//         "geometry": {
//           "type": "Point",
//           "coordinates": [102.0, 0.5]
//         },
//         "properties": {
//           "prop0": "value0"
//         }
//       },
// }

export const showsToGeoCityShow = (edges: Show[], options: SavedOptions = {}): Show[] =>
  edges.map((node) => {
    return {
      ...node,
      icon: isSavedShow(node, options) ? "pin-saved" : "pin",
    }
  })

export const fairToGeoCityFairs = (edges: Fair[]): Fair[] =>
  edges.map((node) => {
    return {
      ...node,
      icon: "pin-fair",
      type: "Fair",
    }
  })

export const convertCityToGeoJSON = (data: any /* STRICTNESS_MIGRATION */) => {
  return {
    type: "FeatureCollection",
    features: data
      // The API has (at least once) given us back shows without locations
      // so we should protect against runtime errors.
      .filter((feature: Show) => feature.location && feature.location.coordinates)
      .map((node: Show) => {
        const coordinates = node.location?.coordinates

        return {
          type: "Feature",
          geometry: {
            type: "Point",
            coordinates: [coordinates?.lng, coordinates?.lat],
          },
          properties: {
            ...node,
          },
        }
      }),
  } as any
}
