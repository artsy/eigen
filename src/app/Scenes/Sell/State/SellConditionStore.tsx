import { SellConditionPhoto } from "app/Scenes/Sell/Components/SellConditionPhotos"
import { Action, Computed, action, computed, createContextStore } from "easy-peasy"
import type { SellConditionRating } from "app/Scenes/Sell/Components/SellConditionRatingPicker"

/** The answers saved on the submission */
export interface SellConditionSavedAnswers {
  rating: SellConditionRating | null
  askingPrice: string
  notes: string
  /** Null until the seller answers */
  hasCertificate: boolean | null
}

/** Step 2's answers. The provider lives on the Condition screen, so going back to step 1 drops them. */
export interface SellConditionStoreModel {
  rating: SellConditionRating | null
  photos: SellConditionPhoto[]
  /** The photos saved on the submission when it was last loaded or saved */
  savedPhotoIDs: string[]
  notes: string
  /** What the submission holds, so answers loaded from it don’t count as new */
  saved: SellConditionSavedAnswers
  /** Whole US dollars as digits, or "" when nothing is entered */
  askingPrice: string
  /** Whether the seller has a certificate of authenticity. Null until answered. */
  hasCertificate: boolean | null
  /** Saved photos the user removed, which the next save deletes */
  removedPhotoIDs: Computed<this, string[]>
  /** Local photos not saved yet, which the next save uploads */
  newPhotoPaths: Computed<this, string[]>
  hasAnswers: Computed<this, boolean>
  setRating: Action<this, SellConditionRating>
  setPhotos: Action<this, SellConditionPhoto[]>
  /** Replaces the list with what the submission now holds, after a save */
  setSavedPhotos: Action<this, SellConditionPhoto[]>
  /** Takes in what the submission holds after a failed save, so a retry sends nothing twice */
  restoreSavedPhotos: Action<this, SellConditionPhoto[]>
  setNotes: Action<this, string>
  /** Takes the answers just saved, so they no longer count as new */
  setSaved: Action<this, SellConditionSavedAnswers>
  setAskingPrice: Action<this, string>
  setHasCertificate: Action<this, boolean>
}

export const toSavedPhotoIDs = (photos: SellConditionPhoto[]) =>
  photos.flatMap((photo) => (photo.imageID ? [photo.imageID] : []))

export const sellConditionStoreModel: SellConditionStoreModel = {
  rating: null,
  photos: [],
  savedPhotoIDs: [],
  notes: "",
  askingPrice: "",
  hasCertificate: null,
  saved: { rating: null, askingPrice: "", notes: "", hasCertificate: null },
  removedPhotoIDs: computed((state) =>
    state.savedPhotoIDs.filter((id) => !state.photos.some((photo) => photo.imageID === id))
  ),
  newPhotoPaths: computed((state) =>
    state.photos.filter((photo) => !photo.imageID).map((photo) => photo.path)
  ),
  hasAnswers: computed(
    (state) =>
      state.rating !== state.saved.rating ||
      state.newPhotoPaths.length > 0 ||
      state.removedPhotoIDs.length > 0 ||
      state.notes.trim() !== state.saved.notes.trim() ||
      state.askingPrice !== state.saved.askingPrice ||
      state.hasCertificate !== state.saved.hasCertificate
  ),
  setRating: action((state, rating) => {
    state.rating = rating
  }),
  setPhotos: action((state, photos) => {
    state.photos = photos
  }),
  setSavedPhotos: action((state, saved) => {
    state.photos = saved
    state.savedPhotoIDs = toSavedPhotoIDs(saved)
  }),
  restoreSavedPhotos: action((state, saved) => {
    const previousIDs = state.savedPhotoIDs
    const wasSaved = (photo: SellConditionPhoto) =>
      !!photo.imageID && previousIDs.includes(photo.imageID)
    const kept = saved.filter(
      (photo) => wasSaved(photo) && state.photos.some(({ imageID }) => imageID === photo.imageID)
    )
    // Metaphysics adds new photos in order, so these are the first of the new local ones
    const added = saved.filter((photo) => !wasSaved(photo))
    const unsaved = state.photos.filter((photo) => !photo.imageID).slice(added.length)

    state.photos = [...kept, ...added, ...unsaved]
    state.savedPhotoIDs = toSavedPhotoIDs(saved)
  }),
  setNotes: action((state, notes) => {
    state.notes = notes
  }),
  setSaved: action((state, saved) => {
    state.saved = saved
  }),
  setAskingPrice: action((state, askingPrice) => {
    state.askingPrice = askingPrice
  }),
  setHasCertificate: action((state, hasCertificate) => {
    state.hasCertificate = hasCertificate
  }),
}

export const SellConditionStore = createContextStore<
  SellConditionStoreModel,
  {},
  Partial<SellConditionStoreModel>
>((runtimeModel) => ({
  ...sellConditionStoreModel,
  ...runtimeModel,
}))
