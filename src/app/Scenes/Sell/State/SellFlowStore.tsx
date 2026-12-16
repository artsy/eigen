import { Action, action, createContextStore } from "easy-peasy"

export interface SellFlowStoreModel {
  /** The resale submission the seller is working on in steps 2 and 3 */
  activeResaleSubmissionID: string | null
  /** The submission whose listing screen sits under the Sell modal, when the flow opened from it */
  openedFromListingID: string | null
  /** Lets the header decide how the edit listing screen closes */
  editStatus: { saving: boolean; hasChanges: boolean }
  setActiveResaleSubmissionID: Action<this, string>
  setEditStatus: Action<this, { saving: boolean; hasChanges: boolean }>
}

export const sellFlowStoreModel: SellFlowStoreModel = {
  activeResaleSubmissionID: null,
  openedFromListingID: null,
  editStatus: { saving: false, hasChanges: false },
  setActiveResaleSubmissionID: action((state, resaleSubmissionID) => {
    state.activeResaleSubmissionID = resaleSubmissionID
  }),
  setEditStatus: action((state, editStatus) => {
    state.editStatus = editStatus
  }),
}

export const SellFlowStore = createContextStore<
  SellFlowStoreModel,
  {},
  Partial<SellFlowStoreModel>
>((injections) => ({
  ...sellFlowStoreModel,
  ...injections,
}))
