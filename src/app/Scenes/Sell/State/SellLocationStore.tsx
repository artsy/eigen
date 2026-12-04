import { SellLocationFields_me$data } from "__generated__/SellLocationFields_me.graphql"
import {
  ResaleSubmissionCourierHandoff,
  ResaleSubmissionPackaging,
  ResaleSubmissionPacker,
} from "__generated__/useUpdateResaleSubmissionMutation.graphql"
import { cleanUserPhoneNumber } from "app/Components/Input/PhoneInput/cleanUserPhoneNumber"
import { countryIndex } from "app/Components/Input/PhoneInput/countries"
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
  /** The address that last filled the phone number */
  phoneNumberAddressID: string | null
  packaging: SellPackaging | null
  packer: SellPacker | null
  courierHandoff: SellCourierHandoff | null
  /** Whether the seller chose the address, rather than the form picking their default */
  addressPicked: boolean
  /** Also fills the phone number from the address when the submission has none yet */
  setAddress: Action<this, SellSavedAddress>
  /** Like `setAddress`, for an address the seller chose */
  pickAddress: Action<this, SellSavedAddress>
  setPhoneNumber: Action<this, string>
  setPackaging: Action<this, SellPackaging>
  setPacker: Action<this, SellPacker>
  setCourierHandoff: Action<this, SellCourierHandoff>
}

/**
 * Adds the country prefix to a saved address's phone number, so it matches what PhoneInput sends.
 * Without the address's country code it falls back to the device's region, as PhoneInput does.
 */
export const withDialCode = (phoneNumber: string, countryCode?: string | null) => {
  if (phoneNumber.trim().startsWith("+")) {
    return phoneNumber.trim()
  }
  const parsed = cleanUserPhoneNumber(phoneNumber)
  const dialCode = countryIndex[countryCode?.toLowerCase() ?? parsed.countryCode]?.dialCode

  return dialCode ? `+${dialCode} ${parsed.phoneNumber}` : phoneNumber.trim()
}

/** Selects the address, and fills the phone number from it when there is none yet */
const selectAddress = (
  state: Pick<SellLocationStoreModel, "address" | "phoneNumber" | "phoneNumberAddressID">,
  address: SellSavedAddress
) => {
  state.address = address

  if (!state.phoneNumber && address.phoneNumber) {
    state.phoneNumber = withDialCode(address.phoneNumber, address.phoneNumberCountryCode)
    state.phoneNumberAddressID = address.internalID
  }
}

export const sellLocationStoreModel: SellLocationStoreModel = {
  address: null,
  phoneNumber: "",
  phoneNumberAddressID: null,
  packaging: null,
  packer: null,
  courierHandoff: null,
  addressPicked: false,
  setAddress: action((state, address) => {
    selectAddress(state, address)
  }),
  pickAddress: action((state, address) => {
    selectAddress(state, address)
    state.addressPicked = true
  }),
  setPhoneNumber: action((state, phoneNumber) => {
    state.phoneNumber = phoneNumber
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
