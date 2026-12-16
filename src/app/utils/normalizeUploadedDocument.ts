import { DocumentPickerResponse } from "@react-native-documents/picker"
import { Image as RNPickerImage } from "react-native-image-crop-picker"

export type NormalizedDocument = {
  abortUploading: (() => void) | undefined | null
  assetId: string | undefined | null
  bucket?: string | null | undefined
  errorMessage: string | undefined | null
  externalUrl: string | undefined | null
  geminiToken: string | undefined | null
  id: string
  item: RNPickerImage | DocumentPickerResponse | null
  loading: boolean
  name: string | undefined | null
  progress: number | undefined | null
  removed: boolean
  size: string | undefined | null
  sourceKey?: string | null | undefined
}
