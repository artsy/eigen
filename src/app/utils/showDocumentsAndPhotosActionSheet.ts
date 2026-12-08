import { DocumentPickerResponse } from "@react-native-documents/picker"
import { LegacyNativeModules } from "app/NativeModules/LegacyNativeModules"
import { isArray } from "lodash"
import { Platform } from "react-native"
import ImagePicker, { Image } from "react-native-image-crop-picker"
import { osMajorVersion } from "./platformUtil"

export async function requestPhotos(allowMultiple = true): Promise<Image[]> {
  if (Platform.OS === "ios" && osMajorVersion() >= 14) {
    return LegacyNativeModules.ARPHPhotoPickerModule.requestPhotos(allowMultiple)
  } else {
    const images = await ImagePicker.openPicker({
      mediaType: "photo",
      multiple: allowMultiple,
    })
    if (isArray(images)) {
      return images
    }
    return [images]
  }
}

export const isImage = (type: Image | DocumentPickerResponse): type is Image => {
  return !!(type as Image).height && !!(type as Image).width
}

export const isDocument = (
  type: Image | DocumentPickerResponse
): type is DocumentPickerResponse => {
  return !!(type as DocumentPickerResponse).uri
}
