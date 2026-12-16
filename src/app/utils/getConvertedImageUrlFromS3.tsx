import {
  getConvectionGeminiKey,
  getGeminiCredentialsForEnvironment,
  uploadFileToS3,
} from "app/Components/PhotoRow/utils/uploadFileToS3"

export async function getConvertedImageUrlFromS3(
  imagePath: string,
  onProgress?: (progress: number) => void
) {
  const convectionKey = await getConvectionGeminiKey()
  const acl = "private"

  const assetCredentials = await getGeminiCredentialsForEnvironment({
    acl,
    name: convectionKey || "",
  })
  const bucket = assetCredentials.policyDocument.conditions.bucket
  // The name ends up in the returned URL, so keep it URL-safe
  const filename = (imagePath.split("/").pop() || "photo.jpg").replace(/[^\w.-]/g, "_")
  const s3 = await uploadFileToS3({
    filePath: imagePath,
    acl,
    assetCredentials,
    filename,
    updateProgress: onProgress,
  })
  return `https://${bucket}.s3.amazonaws.com/${s3.key}`
}
