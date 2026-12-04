import {
  SellSavedAddress,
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
}

describe("SellLocationStore", () => {
  it("fills an empty phone number from the address, but keeps one already typed", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setAddress(ADDRESS)
    expect(store.getState()).toMatchObject({
      phoneNumber: "+1 5550100",
      phoneNumberAddressID: "address-1",
    })

    store.getActions().setPhoneNumber("+1 555 0199")
    store.getActions().setAddress({ ...ADDRESS, internalID: "address-2", phoneNumber: "555 0123" })
    expect(store.getState()).toMatchObject({
      phoneNumber: "+1 555 0199",
      phoneNumberAddressID: "address-1",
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
      phoneNumber: "555 0100",
    })
  })
})

describe("withDialCode", () => {
  it("adds the dial code of the address’s country", () => {
    expect(withDialCode("20 7946 0958", "GB")).toBe("+44 2079460958")
  })

  it("keeps a number that already has a country prefix", () => {
    expect(withDialCode(" +1 212 555 0100 ", "US")).toBe("+1 212 555 0100")
  })
})
