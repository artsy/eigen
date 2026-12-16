/**
 * Makes `Intl.DateTimeFormat#formatToParts` behave like Hermes on iOS for time zone names.
 *
 * Hermes' Apple Intl splits the formatted date wherever a character isn't a letter or digit, so a
 * short zone name such as "GMT+7" comes back as a bare "GMT". Node's Intl returns "GMT+7", so tests
 * need this mock to reproduce what users see on iOS. Restore it with `jest.restoreAllMocks()`.
 */
export const mockHermesIosTimeZoneName = () => {
  const originalFormatToParts = Intl.DateTimeFormat.prototype.formatToParts

  return jest.spyOn(Intl.DateTimeFormat.prototype, "formatToParts").mockImplementation(function (
    this: Intl.DateTimeFormat,
    ...args: Parameters<Intl.DateTimeFormat["formatToParts"]>
  ) {
    return originalFormatToParts
      .apply(this, args)
      .map((part) =>
        part.type === "timeZoneName"
          ? { ...part, value: part.value.match(/^[\p{L}\p{N}]*/u)?.[0] ?? "" }
          : part
      )
  })
}
