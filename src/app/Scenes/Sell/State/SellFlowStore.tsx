import { SupportedSellChannel } from "app/utils/sellChannels"
import { Action, action, createContextStore } from "easy-peasy"

export interface SellFlowStoreModel {
  /** The resale submission the seller is working on in steps 2 and 3 */
  activeResaleSubmissionID: string | null
  /** The submission whose listing screen sits under the Sell modal, when the flow opened from it */
  openedFromListingID: string | null
  /** Lets the header decide how the edit listing screen closes */
  editStatus: { saving: boolean; hasChanges: boolean }
  /** The channel of the submission being edited, so the header can word its title to match */
  editChannel: SupportedSellChannel | null
  setActiveResaleSubmissionID: Action<this, string>
  setEditChannel: Action<this, SupportedSellChannel>
  setEditStatus: Action<this, { saving: boolean; hasChanges: boolean }>
}

export const sellFlowStoreModel: SellFlowStoreModel = {
  activeResaleSubmissionID: null,
  openedFromListingID: null,
  editStatus: { saving: false, hasChanges: false },
  editChannel: null,
  setActiveResaleSubmissionID: action((state, resaleSubmissionID) => {
    state.activeResaleSubmissionID = resaleSubmissionID
  }),
  setEditChannel: action((state, channel) => {
    state.editChannel = channel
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
