import { getImageSize } from "app/utils/getImageSize"
import { ImageManipulator, SaveFormat } from "expo-image-manipulator"

const MAX_DIMENSION = 2048
const JPEG_COMPRESS_QUALITY = 0.8

/**
 * Re-encodes a picked photo as a JPEG no larger than `MAX_DIMENSION` on its long side.
 * `uploadFileToS3` labels every image `image/jpeg`, so a HEIC from the library would otherwise
 * reach S3 mislabeled, and a full-resolution photo is far larger than any upload here needs.
 */
export async function prepareImageForUpload(uri: string): Promise<string> {
  const { width, height } = await getImageSize(uri)
  const context = ImageManipulator.manipulate(uri)

  if (Math.max(width, height) > MAX_DIMENSION) {
    context.resize(width >= height ? { width: MAX_DIMENSION } : { height: MAX_DIMENSION })
  }

  const result = await (
    await context.renderAsync()
  ).saveAsync({
    compress: JPEG_COMPRESS_QUALITY,
    format: SaveFormat.JPEG,
  })

  return result.uri
}
