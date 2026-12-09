import { getListingStatus } from "app/Scenes/MyCollection/utils/listingStatus"

const submission = {
  statusMessage: "Status message",
  priceListed: null,
}

describe("getListingStatus", () => {
  it("says an accepted listing is in progress", () => {
    expect(getListingStatus({ ...submission, state: "ACCEPTED" })).toEqual({
      label: "In progress",
      dotColor: "blue100",
    })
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
