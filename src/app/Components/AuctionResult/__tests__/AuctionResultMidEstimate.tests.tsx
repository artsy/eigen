import { ratioColor } from "app/Components/AuctionResult/AuctionResultMidEstimate"

describe("ratioColor", () => {
  it("is green when the percentage is greater than 5", () => {
    expect(ratioColor("25%")).toBe("green100")
  })

  it("is red when the percentage is less than -5", () => {
    expect(ratioColor("-25%")).toBe("red100")
  })

  it("is mono60 when the percentage is between -5 and 5", () => {
    expect(ratioColor("2%")).toBe("mono60")
    expect(ratioColor("-2%")).toBe("mono60")
  })
})
