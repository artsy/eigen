import { unwrapLoginRedirect } from "./unwrapLoginRedirect"

describe("unwrapLoginRedirect", () => {
  it("returns the page a login redirect was going to", () => {
    const url =
      "https://www.artsy.net/login?utm_source=braze&redirectTo=%2Fframed%2F2026%2Fstories%3Futm_source%3Dbraze"

    expect(unwrapLoginRedirect(url)).toEqual(
      "https://www.artsy.net/framed/2026/stories?utm_source=braze"
    )
  })

  it("unwraps the other login and sign-up paths", () => {
    ;["/log_in", "/signup", "/sign_up"].forEach((path) => {
      expect(
        unwrapLoginRedirect(`https://www.artsy.net${path}?redirectTo=%2Fartist%2Fbanksy`)
      ).toEqual("https://www.artsy.net/artist/banksy")
    })
  })

  it("leaves other pages alone", () => {
    const url = "https://www.artsy.net/artist/banksy?redirectTo=%2Fsettings"
    expect(unwrapLoginRedirect(url)).toEqual(url)
  })

  it("leaves a login page without a redirect alone", () => {
    expect(unwrapLoginRedirect("https://www.artsy.net/login")).toEqual(
      "https://www.artsy.net/login"
    )
  })

  it("ignores a redirect to another site", () => {
    ;["https://evil.example/x", "//evil.example/x"].forEach((redirectTo) => {
      const url = `https://www.artsy.net/login?redirectTo=${encodeURIComponent(redirectTo)}`
      expect(unwrapLoginRedirect(url)).toEqual(url)
    })
  })
})
