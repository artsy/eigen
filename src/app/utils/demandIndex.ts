import { Color } from "@artsy/palette-mobile"

export const DEMAND_INDEX_MAX = 10

/** An artwork's demand rank (0 to 1) as the 0 to 10 Demand Index My Collection and Sell show */
export const getDemandIndex = (demandRank: number) => {
  const score = Number((demandRank * DEMAND_INDEX_MAX).toFixed(2))

  return {
    score,
    // A rounded-up 10.0 would read as a perfect score
    label: score.toFixed(1) === "10.0" ? "9.9" : score.toFixed(1),
    color: (score >= 7 ? "blue100" : "mono60") as Color,
    /** How far along the 0 to 10 bar the score sits */
    percent: Math.min((score / DEMAND_INDEX_MAX) * 100, 100),
    isHighDemand: score >= 9,
  }
}
