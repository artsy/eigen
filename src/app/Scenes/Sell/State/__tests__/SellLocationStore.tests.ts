import { SellSavedAddress, sellLocationStoreModel } from "app/Scenes/Sell/State/SellLocationStore"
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
}

describe("SellLocationStore", () => {
  it("tells an address the seller picked from the default filled in for them", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setAddress(ADDRESS)
    expect(store.getState().addressPicked).toBe(false)

    store.getActions().pickAddress({ ...ADDRESS, internalID: "address-2" })
    expect(store.getState()).toMatchObject({
      address: { internalID: "address-2" },
      addressPicked: true,
    })
  })

  it("leaves the phone number for the seller to type", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setAddress(ADDRESS)
    store.getActions().pickAddress(ADDRESS)
    expect(store.getState().phoneNumber).toBe("")
  })

  it("forgets whether the number was valid once it changes", () => {
    const store = createStore(sellLocationStoreModel)

    store.getActions().setPhoneNumber("+1 (212) 555-0100")
    store.getActions().setPhoneNumberValid(true)
    store.getActions().setPhoneNumber("+1 (212) 555-01")
    expect(store.getState().phoneNumberValid).toBeNull()
  })
})
