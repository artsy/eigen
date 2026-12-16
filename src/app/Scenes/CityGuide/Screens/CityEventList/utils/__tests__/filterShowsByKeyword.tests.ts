import { filterShowsByKeyword } from "app/Scenes/CityGuide/Screens/CityEventList/utils/filterShowsByKeyword"
import { Show } from "app/Scenes/CityGuide/utils/types"

const show = (name: string, partnerName?: string) =>
  ({ id: name, name, partner: partnerName ? { name: partnerName } : null }) as unknown as Show

describe("filterShowsByKeyword", () => {
  const shows = [
    show("Frida Kahlo: Retrospective", "Gagosian"),
    show("Tracey Emin", "White Cube"),
    show("Zoë Paul", "Café Gallery"),
  ]

  it("returns every show for an empty or whitespace keyword", () => {
    expect(filterShowsByKeyword(shows, "")).toEqual(shows)
    expect(filterShowsByKeyword(shows, "   ")).toEqual(shows)
  })

  it("matches the show name, ignoring case", () => {
    expect(filterShowsByKeyword(shows, "TRACEY")).toEqual([shows[1]])
  })

  it("matches the partner name", () => {
    expect(filterShowsByKeyword(shows, "gagosian")).toEqual([shows[0]])
  })

  it("requires every term to match, in any order", () => {
    expect(filterShowsByKeyword(shows, "kahlo frida")).toEqual([shows[0]])
    expect(filterShowsByKeyword(shows, "frida emin")).toEqual([])
  })

  it("ignores diacritics", () => {
    expect(filterShowsByKeyword(shows, "zoe")).toEqual([shows[2]])
    expect(filterShowsByKeyword(shows, "cafe")).toEqual([shows[2]])
  })

  it("returns nothing when no show matches", () => {
    expect(filterShowsByKeyword(shows, "picasso")).toEqual([])
  })
})
