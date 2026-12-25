import { getSearchRailCardWidth } from "app/Scenes/Search/components/searchRailCardWidth"

describe("getSearchRailCardWidth", () => {
  it.each([375, 440, 466, 700])("fits two and a half cards in a window %i wide", (width) => {
    const cardWidth = getSearchRailCardWidth(width, 20, 20, 10)

    expect(cardWidth).toBeCloseTo((width - 40 - 2 * 10) / 2.5)
  })

  it.each([744, 834, 951, 1210, 1366])(
    "keeps the cards below the maximum width in a window %i wide",
    (width) => {
      const cardWidth = getSearchRailCardWidth(width, 20, 20, 10)

      expect(cardWidth).toBeGreaterThan(100)
      expect(cardWidth).toBeLessThanOrEqual(150)
    }
  )
})
