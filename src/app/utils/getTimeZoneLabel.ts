import { DateTime } from "luxon"

const BARE_OFFSET_PREFIX = /^(GMT|UTC)$/

/**
 * Short time zone label for a date, e.g. "CET", "EST" or "GMT+7". Use it instead of Luxon's `ZZZZ`.
 *
 * `ZZZZ` is the Intl short zone name. On iOS, Hermes' `formatToParts` cuts that name at the first
 * character that isn't a letter or digit, so "GMT+7" comes back as a bare "GMT" (and "UTC+7", used
 * by locales such as French, as "UTC"). That reads as UTC+0. When we get a bare prefix for a zone
 * that isn't at UTC+0, we add the real offset back.
 */
export const getTimeZoneLabel = (dateTime: DateTime): string => {
  const shortName = dateTime.offsetNameShort

  if (shortName && BARE_OFFSET_PREFIX.test(shortName) && dateTime.offset !== 0) {
    return `${shortName}${dateTime.toFormat("Z")}`
  }

  return shortName ?? ""
}
