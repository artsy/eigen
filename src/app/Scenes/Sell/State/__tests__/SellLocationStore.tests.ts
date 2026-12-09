import {
  SellSavedAddress,
  addressPhoneNumber,
  sellLocationStoreModel,
  withDialCode,
} from "app/Scenes/Sell/State/SellLocationStore"
import { createStore } from "easy-peasy"

const ADDRESS: SellSavedAddress = {
  internalID: "address-1",
  name: "Collector",
  addressLine1: "401 Broadway",
  addressLine2: null,
  city: "New York",
  region: "NY",
  postalCode: "10013",
  country: "US",
  isDefault: true,
  phoneNumber: "555 0100",
  phoneNumberCountryCode: "US",
  phoneNumberParsed: null,
}

describe("SellLocationStore", () => {
  it("fills an empty phone number from the address, but keeps one already typed", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setAddress(ADDRESS)
    expect(store.getState()).toMatchObject({
      phoneNumber: "+1 5550100",
      phoneNumberFillCount: 1,
    })

    store.getActions().setPhoneNumber("+1 555 0199")
    store.getActions().setAddress({ ...ADDRESS, internalID: "address-2", phoneNumber: "555 0123" })
    expect(store.getState()).toMatchObject({
      phoneNumber: "+1 555 0199",
      phoneNumberFillCount: 1,
    })
  })

  it("tells an address the seller picked from the default filled in for them", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setAddress(ADDRESS)
    expect(store.getState().addressPicked).toBe(false)

    store.getActions().pickAddress({ ...ADDRESS, internalID: "address-2" })
    expect(store.getState()).toMatchObject({
      address: { internalID: "address-2" },
      addressPicked: true,
      phoneNumber: "+1 5550100",
    })
  })

  it("forgets whether the number was valid once it changes", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setPhoneNumber("+1 (212) 555-0100")
    store.getActions().setPhoneNumberValid(true)
    store.getActions().setPhoneNumber("+1 (212) 555-01")
    expect(store.getState().phoneNumberValid).toBeNull()
  })

  it("counts every fill, even from the same address after the number was cleared", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setAddress(ADDRESS)
    store.getActions().setPhoneNumber("")
    store.getActions().setAddress(ADDRESS)
    expect(store.getState()).toMatchObject({
      phoneNumber: "+1 5550100",
      phoneNumberFillCount: 2,
    })
  })
})

describe("SellLocationStore with a blank address number", () => {
  it("leaves the phone number empty", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setAddress({ ...ADDRESS, phoneNumber: "  " })
    expect(store.getState()).toMatchObject({ phoneNumber: "", phoneNumberFillCount: 0 })
  })
})

describe("addressPhoneNumber", () => {
  it("uses the number the server parsed with the address’s region", () => {
    expect(
      addressPhoneNumber({
        ...ADDRESS,
        phoneNumber: "1 212 555 0100",
        phoneNumberParsed: { countryCode: "1", display: "+12125550100" },
      })
    ).toBe("+1 2125550100")
  })

  it("adds the dial code itself when the server couldn’t parse the number", () => {
    expect(addressPhoneNumber({ ...ADDRESS, phoneNumber: "212 555 0100" })).toBe("+1 2125550100")
  })
})

describe("withDialCode", () => {
  it("adds the dial code of the address’s country", () => {
    expect(withDialCode("20 7946 0958", "GB")).toBe("+44 2079460958")
  })

  it("falls back to the device’s region for a country code it doesn’t know", () => {
    expect(withDialCode("212 555 0100", "+1")).toBe("+1 2125550100")
  })

  it("keeps a number that already has a country prefix", () => {
    expect(withDialCode(" +1 212 555 0100 ", "US")).toBe("+1 212 555 0100")
  })
})
