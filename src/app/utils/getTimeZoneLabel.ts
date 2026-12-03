import { DateTime } from "luxon"

/**
 * Short time zone label for a date, e.g. "CET", "EST" or "GMT+7".
 *
 * Luxon's `ZZZZ` is the Intl short zone name. On Hermes it comes back as a bare "GMT" for zones
 * that have no abbreviation (e.g. Asia/Ho_Chi_Minh), which reads as UTC+0. For those we build the
 * label from the real offset instead.
 */
export const getTimeZoneLabel = (dateTime: DateTime): string => {
  const shortName = dateTime.offsetNameShort

  if (shortName === "GMT" && dateTime.offset !== 0) {
    return `GMT${dateTime.toFormat("Z")}`
  }

  return shortName ?? ""
}
