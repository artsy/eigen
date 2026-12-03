import { getTimeZoneLabel } from "app/utils/getTimeZoneLabel"
import { DateTime } from "luxon"

describe("getTimeZoneLabel", () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  // Hermes returns a bare "GMT" for zones without an abbreviation; Node's Intl prints "GMT+7",
  // so stub the short name to reproduce the device behaviour.
  const stubShortName = (name: string) =>
    jest.spyOn(DateTime.prototype, "offsetNameShort", "get").mockReturnValue(name)

  it("shows the offset when the short name is a bare GMT for an offset zone", () => {
    stubShortName("GMT")
    const dateTime = DateTime.fromISO("2026-12-06T11:18:00Z", { zone: "Asia/Ho_Chi_Minh" })

    expect(getTimeZoneLabel(dateTime)).toBe("GMT+7")
  })

  it("keeps minutes for half-hour offsets", () => {
    stubShortName("GMT")
    const dateTime = DateTime.fromISO("2026-12-06T11:18:00Z", { zone: "Asia/Kolkata" })

    expect(getTimeZoneLabel(dateTime)).toBe("GMT+5:30")
  })

  it("keeps GMT for a zone at UTC+0", () => {
    stubShortName("GMT")
    const dateTime = DateTime.fromISO("2026-12-06T11:18:00Z", { zone: "UTC" })

    expect(getTimeZoneLabel(dateTime)).toBe("GMT")
  })

  it("keeps named abbreviations", () => {
    stubShortName("CET")
    const dateTime = DateTime.fromISO("2026-12-06T11:18:00Z", { zone: "Europe/Berlin" })

    expect(getTimeZoneLabel(dateTime)).toBe("CET")
  })
})
