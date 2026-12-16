import { sellConditionStoreModel } from "app/Scenes/Sell/State/SellConditionStore"
import { createStore } from "easy-peasy"

const SAVED = { path: "https://images.example.com/saved.jpg", imageID: "image-1" }

const storeWithSavedPhoto = () => {
  const store = createStore(sellConditionStoreModel)
  store.getActions().setSavedPhotos([SAVED])
  return store
}

describe("SellConditionStore", () => {
  it("doesn’t count saved photos as answers, but counts new and removed ones", () => {
    const store = storeWithSavedPhoto()
    expect(store.getState().hasAnswers).toBe(false)

    store.getActions().setPhotos([SAVED, { path: "file:///new.jpg" }])
    expect(store.getState().hasAnswers).toBe(true)

    store.getActions().setPhotos([])
    expect(store.getState().hasAnswers).toBe(true)
  })

  it("takes in photos saved before a failed save, and keeps the rest to retry", () => {
    const store = storeWithSavedPhoto()
    store.getActions().setPhotos([SAVED, { path: "file:///a.jpg" }, { path: "file:///b.jpg" }])

    const savedA = { path: "https://images.example.com/a.jpg", imageID: "image-a" }
    store.getActions().restoreSavedPhotos([SAVED, savedA])

    expect(store.getState().photos).toEqual([SAVED, savedA, { path: "file:///b.jpg" }])
    expect(store.getState().savedPhotoIDs).toEqual(["image-1", "image-a"])
  })

  it("keeps a removed saved photo hidden when its delete failed, so a retry deletes it", () => {
    const store = storeWithSavedPhoto()
    store.getActions().setPhotos([])

    store.getActions().restoreSavedPhotos([SAVED])

    expect(store.getState().photos).toEqual([])
    expect(store.getState().savedPhotoIDs).toEqual(["image-1"])
  })
})

describe("SellConditionStore saved answers", () => {
  const SAVED_ANSWERS = {
    rating: "GOOD" as const,
    askingPrice: "3200",
    notes: "Signed on the back",
    hasCertificate: true,
  }

  const storeWithSavedAnswers = () =>
    createStore({ ...sellConditionStoreModel, ...SAVED_ANSWERS, saved: SAVED_ANSWERS })

  it("doesn’t count answers loaded from the submission as new", () => {
    expect(storeWithSavedAnswers().getState().hasAnswers).toBe(false)
  })

  it.each([
    [
      "rating",
      (store: ReturnType<typeof storeWithSavedAnswers>) => store.getActions().setRating("FAIR"),
    ],
    [
      "asking price",
      (store: ReturnType<typeof storeWithSavedAnswers>) =>
        store.getActions().setAskingPrice("3500"),
    ],
    [
      "notes",
      (store: ReturnType<typeof storeWithSavedAnswers>) =>
        store.getActions().setNotes("Small tear"),
    ],
    [
      "certificate answer",
      (store: ReturnType<typeof storeWithSavedAnswers>) =>
        store.getActions().setHasCertificate(false),
    ],
  ])("counts a changed %s as new until it’s saved", (_, change) => {
    const store = storeWithSavedAnswers()
    change(store)
    expect(store.getState().hasAnswers).toBe(true)

    const { rating, askingPrice, notes, hasCertificate } = store.getState()
    store.getActions().setSaved({ rating, askingPrice, notes, hasCertificate })
    expect(store.getState().hasAnswers).toBe(false)
  })

  it("ignores whitespace around the saved notes", () => {
    const store = createStore({
      ...sellConditionStoreModel,
      notes: "Signed on the back\n",
      saved: { rating: null, askingPrice: "", notes: "Signed on the back\n", hasCertificate: null },
    })
    expect(store.getState().hasAnswers).toBe(false)
  })
})
