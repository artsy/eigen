import { SellLocationFields_me$data } from "__generated__/SellLocationFields_me.graphql"
import {
  ResaleSubmissionCourierHandoff,
  ResaleSubmissionPackaging,
  ResaleSubmissionPacker,
} from "__generated__/useUpdateResaleSubmissionMutation.graphql"
import { Action, action, createContextStore } from "easy-peasy"
import type { ExtractNodeType } from "app/utils/relayHelpers"

export type SellSavedAddress = ExtractNodeType<SellLocationFields_me$data["addressConnection"]>

/** The Sell flow is US only, so other addresses show but can't be picked */
export const isSellableAddress = (address: SellSavedAddress) => address.country === "US"

// The shipping answers use the resale submission's own values, so they save as they are
export type SellPackaging = Exclude<ResaleSubmissionPackaging, "%future added value">
export type SellPacker = Exclude<ResaleSubmissionPacker, "%future added value">
export type SellCourierHandoff = Exclude<ResaleSubmissionCourierHandoff, "%future added value">

/** Step 3's answers. The provider lives on the LocationAndContact screen. */
export interface SellLocationStoreModel {
  address: SellSavedAddress | null
  phoneNumber: string
  /** Set while the phone number is the one filled from an address, which may have no dial code */
  phoneNumberCountryCode: string | null
  /** The address that last filled the phone number */
  phoneNumberAddressID: string | null
  packaging: SellPackaging | null
  packer: SellPacker | null
  courierHandoff: SellCourierHandoff | null
  /** Whether the seller chose the address, rather than the form picking their default */
  addressPicked: boolean
  /** Also fills an empty phone number from the address */
  setAddress: Action<this, SellSavedAddress>
  /** Like `setAddress`, for an address the seller chose */
  pickAddress: Action<this, SellSavedAddress>
  setPhoneNumber: Action<this, string>
  setPackaging: Action<this, SellPackaging>
  setPacker: Action<this, SellPacker>
  setCourierHandoff: Action<this, SellCourierHandoff>
}

export const sellLocationStoreModel: SellLocationStoreModel = {
  address: null,
  phoneNumber: "",
  phoneNumberCountryCode: null,
  phoneNumberAddressID: null,
  packaging: null,
  packer: null,
  courierHandoff: null,
  addressPicked: false,
  setAddress: action((state, address) => {
    state.address = address

    if (!state.phoneNumber && address.phoneNumber) {
      state.phoneNumber = address.phoneNumber
      state.phoneNumberCountryCode = address.phoneNumberCountryCode ?? null
      state.phoneNumberAddressID = address.internalID
    }
  }),
  pickAddress: action((state, address) => {
    state.address = address
    state.phoneNumber ||= address.phoneNumber ?? ""
    state.addressPicked = true
  }),
  setPhoneNumber: action((state, phoneNumber) => {
    state.phoneNumber = phoneNumber
    state.phoneNumberCountryCode = null
  }),
  setPackaging: action((state, packaging) => {
    state.packaging = packaging
  }),
  setPacker: action((state, packer) => {
    state.packer = packer
  }),
  setCourierHandoff: action((state, courierHandoff) => {
    state.courierHandoff = courierHandoff
  }),
}

export const SellLocationStore = createContextStore<
  SellLocationStoreModel,
  {},
  Partial<SellLocationStoreModel>
>((runtimeModel) => ({
  ...sellLocationStoreModel,
  ...runtimeModel,
}))
