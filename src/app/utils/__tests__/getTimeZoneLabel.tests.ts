import { getTimeZoneLabel } from "app/utils/getTimeZoneLabel"
import { mockHermesIosTimeZoneName } from "app/utils/tests/mockHermesIosTimeZoneName"
import { DateTime } from "luxon"

const at = (zone: string, locale = "en-US") =>
  DateTime.fromISO("2026-12-06T11:18:00Z", { zone, locale })

describe("getTimeZoneLabel", () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe("when Intl cuts the name down to a bare prefix (Hermes on iOS)", () => {
    beforeEach(() => {
      mockHermesIosTimeZoneName()
    })

    it("shows the offset for a zone without an abbreviation", () => {
      expect(getTimeZoneLabel(at("Asia/Ho_Chi_Minh"))).toBe("GMT+7")
    })

    it("keeps minutes for half-hour offsets", () => {
      expect(getTimeZoneLabel(at("Asia/Kolkata"))).toBe("GMT+5:30")
    })

    it("shows negative offsets", () => {
      expect(getTimeZoneLabel(at("America/Sao_Paulo"))).toBe("GMT-3")
    })

    it("keeps the UTC prefix that locales such as French use", () => {
      expect(getTimeZoneLabel(at("Asia/Ho_Chi_Minh", "fr-FR"))).toBe("UTC+7")
    })

    it("keeps GMT for a zone at UTC+0", () => {
      expect(getTimeZoneLabel(at("Europe/London"))).toBe("GMT")
    })

    it("keeps UTC for the UTC zone", () => {
      expect(getTimeZoneLabel(at("UTC"))).toBe("UTC")
    })

    it("keeps named abbreviations", () => {
      expect(getTimeZoneLabel(at("America/New_York"))).toBe("EST")
    })
  })

  it("keeps the label when Intl already includes the offset", () => {
    expect(getTimeZoneLabel(at("Asia/Ho_Chi_Minh"))).toBe("GMT+7")
  })
})
