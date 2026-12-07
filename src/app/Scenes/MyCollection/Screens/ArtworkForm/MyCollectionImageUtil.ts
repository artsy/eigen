import { ArtworkFormValues, Image } from "app/Scenes/MyCollection/State/MyCollectionArtworkModel"
import { getConvertedImageUrlFromS3 } from "app/utils/getConvertedImageUrlFromS3"

/**
 * Upload photos to s3 bucket
 * used to pass the s3 urls on artwork upload for processing by Gemini
 * @param photos
 * @returns urls of the uploaded images
 */
export const uploadPhotos = async (photos: ArtworkFormValues["photos"]) => {
  // only recently added photos have a path
  const imagePaths: string[] = photos
    .map((photo) => photo.path)
    .filter((path): path is string => path !== undefined)
  const externalImageUrls: string[] = []

  const urls = await Promise.all(imagePaths.map((path) => getConvertedImageUrlFromS3(path)))
  if (urls) {
    urls.forEach((url) => {
      if (!url) {
        console.error(`Could not get converted image url for ${imagePaths[urls.indexOf(url)]}`)
        return
      }
      externalImageUrls.push(url)
    })
  }

  return externalImageUrls
}

/**
 * Determine if a returned image object is still being processed by Gemini
 * Gemini returns an array of image versions which will be populated with
 * more versions as processing completes
 * @param image
 * @param soughtVersion
 * @returns boolean, whether the soughtVersion is done processing
 */
export const imageIsProcessing = (image: Image | null, soughtVersion: string) => {
  if (!image) {
    return false
  }

  const isProcessing = !image.imageVersions?.includes(soughtVersion)
  return isProcessing
}
