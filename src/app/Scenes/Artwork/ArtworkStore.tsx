import { action, Action, createContextStore } from "easy-peasy"

export interface ArtworkStoreModel {
  auctionState: string | null
  selectedEditionId: string | null
  /** The picture the carousel is on. It lives here so it survives a change of layout */
  imageIndex: number
  isImageFullScreen: boolean
  setAuctionState: Action<this, string | null>
  setSelectedEditionId: Action<this, string | null>
  setImageIndex: Action<this, number>
  setIsImageFullScreen: Action<this, boolean>
}

export const artworkModel: ArtworkStoreModel = {
  auctionState: null,
  selectedEditionId: null,
  imageIndex: 0,
  isImageFullScreen: false,
  setAuctionState: action((state, payload) => {
    state.auctionState = payload
  }),
  setSelectedEditionId: action((state, payload) => {
    state.selectedEditionId = payload
  }),
  setImageIndex: action((state, payload) => {
    state.imageIndex = payload
  }),
  setIsImageFullScreen: action((state, payload) => {
    state.isImageFullScreen = payload
  }),
}

export const ArtworkStore = createContextStore<ArtworkStoreModel>(
  (initialData) => ({
    ...artworkModel,
    ...initialData,
  }),
  { name: "ArtworkStore" }
)

export const ArtworkStoreProvider = ArtworkStore.Provider
