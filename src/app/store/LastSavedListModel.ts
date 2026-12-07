import { action, Action } from "easy-peasy"
import { GlobalStore } from "./GlobalStore"

// Expires the remembered list so a later session isn't silently defaulted to a stale custom list.
export const LAST_SAVED_LIST_TTL = 24 * 60 * 60 * 1000

export interface LastSavedList {
  internalID: string
  name: string
  default: boolean
  savedAt: number
}

export const isLastSavedListExpired = (list: LastSavedList | null): boolean => {
  return !list || !list.savedAt || Date.now() - list.savedAt > LAST_SAVED_LIST_TTL
}

export interface LastSavedListModel {
  lastSavedList: LastSavedList | null
  setLastSavedList: Action<this, Omit<LastSavedList, "savedAt"> | null>
  forgetListIfMatches: Action<this, string>
  forgetIfExpired: Action<this>
  renameListIfMatches: Action<this, { internalID: string; name: string }>
}

export const getLastSavedListModel = (): LastSavedListModel => ({
  lastSavedList: null,
  setLastSavedList: action((state, lastSavedList) => {
    state.lastSavedList = lastSavedList ? { ...lastSavedList, savedAt: Date.now() } : null
  }),
  forgetListIfMatches: action((state, internalID) => {
    if (state.lastSavedList?.internalID === internalID) {
      state.lastSavedList = null
    }
  }),
  forgetIfExpired: action((state) => {
    if (isLastSavedListExpired(state.lastSavedList)) {
      state.lastSavedList = null
    }
  }),
  renameListIfMatches: action((state, { internalID, name }) => {
    if (state.lastSavedList?.internalID === internalID) {
      state.lastSavedList = { ...state.lastSavedList, name }
    }
  }),
})

export const useLastSavedList = () => {
  return GlobalStore.useAppState((state) =>
    isLastSavedListExpired(state.lastSavedList.lastSavedList)
      ? null
      : state.lastSavedList.lastSavedList
  )
}
