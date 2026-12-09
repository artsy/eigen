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
  /** Whether PhoneInput found the phone number valid, or null until it has checked it */
  phoneNumberValid: boolean | null
  /** Counts the times an address filled the phone number, so the field can show each fill */
  phoneNumberFillCount: number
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
  setPhoneNumberValid: Action<this, boolean>
  setPackaging: Action<this, SellPackaging>
  setPacker: Action<this, SellPacker>
  setCourierHandoff: Action<this, SellCourierHandoff>
}

/**
 * Adds the country prefix to a saved address's phone number, so it matches what PhoneInput sends.
 * Without a known country code for the address it falls back to the device's region, as
 * PhoneInput does.
 */
export const withDialCode = (phoneNumber: string, countryCode?: string | null) => {
  if (phoneNumber.trim().startsWith("+")) {
    return phoneNumber.trim()
  }
  const parsed = cleanUserPhoneNumber(phoneNumber)
  const country =
    (countryCode && countryIndex[countryCode.toLowerCase()]) || countryIndex[parsed.countryCode]

  return country?.dialCode ? `+${country.dialCode} ${parsed.phoneNumber}` : phoneNumber.trim()
}

/**
 * A saved address's phone number in the format PhoneInput sends. The server parses it with the
 * address's own region, so that comes first: parsing it on the device would use the device's
 * region, which can keep a trunk prefix (a US "1 212 555 0100" on a UK phone).
 */
export const addressPhoneNumber = (address: SellSavedAddress) => {
  const { countryCode, display } = address.phoneNumberParsed ?? {}

  if (countryCode && display?.startsWith(`+${countryCode}`)) {
    return `+${countryCode} ${display.slice(countryCode.length + 1)}`
  }

  return withDialCode(address.phoneNumber ?? "", address.phoneNumberCountryCode)
}

/** Selects the address, and fills the phone number from it when there is none yet */
const selectAddress = (
  state: Pick<
    SellLocationStoreModel,
    "address" | "phoneNumber" | "phoneNumberValid" | "phoneNumberFillCount"
  >,
  address: SellSavedAddress
) => {
  state.address = address

  if (!state.phoneNumber && address.phoneNumber?.trim()) {
    state.phoneNumber = addressPhoneNumber(address)
    state.phoneNumberValid = null
    state.phoneNumberFillCount += 1
  }
}

export const sellLocationStoreModel: SellLocationStoreModel = {
  address: null,
  phoneNumber: "",
  phoneNumberValid: null,
  phoneNumberFillCount: 0,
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
    state.phoneNumberValid = null
  }),
  setPhoneNumberValid: action((state, phoneNumberValid) => {
    state.phoneNumberValid = phoneNumberValid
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
