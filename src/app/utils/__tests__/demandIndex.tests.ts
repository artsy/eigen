import { getDemandIndex } from "app/utils/demandIndex"

describe("getDemandIndex", () => {
  it("puts the rank on a 0 to 10 scale with one decimal", () => {
    expect(getDemandIndex(0.62)).toEqual({
      score: 6.2,
      label: "6.2",
      color: "mono60",
      percent: 62,
      isHighDemand: false,
    })
  })

  it("shows 9.9 rather than a rounded-up 10.0", () => {
    const demandIndex = getDemandIndex(0.996)
    expect(demandIndex.label).toBe("9.9")
    expect(demandIndex.percent).toBeCloseTo(99.6)
  })

  it("turns blue from 7 and marks high demand from 9", () => {
    expect(getDemandIndex(0.7)).toMatchObject({ color: "blue100", isHighDemand: false })
    expect(getDemandIndex(0.9)).toMatchObject({ color: "blue100", isHighDemand: true })
  })

  it("keeps the bar within its track", () => {
    expect(getDemandIndex(1.2).percent).toBe(100)
  })
})
