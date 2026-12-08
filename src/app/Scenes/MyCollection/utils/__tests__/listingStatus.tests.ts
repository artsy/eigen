import { getListingStatus } from "app/Scenes/MyCollection/utils/listingStatus"

const submission = {
  statusMessage: "Status message",
  missingRequirements: [],
  priceListed: null,
}

describe("getListingStatus", () => {
  it.each([
    [["condition", "packaging"], "In progress · Step 2 of 3"],
    [["price_listed_minor"], "In progress · Step 2 of 3"],
    [["packaging", "user_address_id"], "In progress · Step 3 of 3"],
    [[], "In progress · Step 3 of 3"],
  ])("places an in-progress listing missing %j on its step", (missingRequirements, label) => {
    expect(
      getListingStatus({ ...submission, state: "ACCEPTED", missingRequirements })
    ).toMatchObject({ label, dotColor: "blue100" })
  })

  it("says a listed work is live, with its asking price", () => {
    expect(
      getListingStatus({ ...submission, state: "LISTED", priceListed: { display: "US$3,200" } })
    ).toEqual({ label: "Live on Artsy", dotColor: "green100", detail: "US$3,200 asking price" })
  })

  it("says how long the auction review takes", () => {
    expect(getListingStatus({ ...submission, state: "AUCTION_REVIEW" })).toEqual({
      label: "In review",
      dotColor: "orange100",
      detail: "Specialist review · up to 5 days",
    })
  })

  it("falls back to the server’s message for rejected and canceled listings", () => {
    expect(getListingStatus({ ...submission, state: "REJECTED" })).toEqual({
      label: "Status message",
      dotColor: "red100",
    })
    expect(getListingStatus({ ...submission, state: "CANCELED" })).toEqual({
      label: "Status message",
      dotColor: "mono30",
    })
  })
})
