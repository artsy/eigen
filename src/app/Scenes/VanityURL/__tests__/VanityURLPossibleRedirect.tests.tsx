import { fireEvent, screen, waitFor } from "@testing-library/react-native"
import { VanityURLPossibleRedirect } from "app/Scenes/VanityURL/VanityURLPossibleRedirect"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { navigate } from "app/system/navigation/navigate"
import { fetchMockResponseOnce } from "app/utils/tests/fetchMockHelpers"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import fetchMock from "jest-fetch-mock"
import { Linking } from "react-native"

jest.mock("@artsy/palette-mobile", () => {
  const { View } = require("react-native")
  return {
    ...jest.requireActual("@artsy/palette-mobile"),
    Spinner: () => <View testID="spinner" />,
  }
})

// ArtsyWebViewPage renders an ArtsyWebView for the given url
jest.mock("app/Components/ArtsyWebView", () => {
  const { Text } = require("react-native")
  return {
    ...jest.requireActual("app/Components/ArtsyWebView"),
    ArtsyWebViewPage: ({ url }: { url: string }) => <Text testID="ArtsyWebViewPage">{url}</Text>,
  }
})

beforeEach(() => {
  __globalStoreTestUtils__?.setProductionMode()
  __globalStoreTestUtils__?.injectState({ auth: { userAccessToken: "authenticationToken" } })
  fetchMock.resetMocks()
})

describe(VanityURLPossibleRedirect, () => {
  it("shows a loading spinner before anything has happened", async () => {
    // Keep the request pending: render now flushes a resolved fetch before it returns
    fetchMock.mockResponseOnce(() => new Promise(() => {}))

    await renderWithWrappers(<VanityURLPossibleRedirect slug="test" />)
    expect(screen.getAllByTestId("spinner")).toHaveLength(1)
  })

  it("sends a fetch request", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://www.artsy.net/test" })

    await renderWithWrappers(<VanityURLPossibleRedirect slug="test" />)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]).toMatchInlineSnapshot(`
      [
        "https://www.artsy.net/test",
        {
          "headers": {
            "X-Access-Token": "authenticationToken",
          },
          "method": "HEAD",
        },
      ]
    `)
  })

  it("preserves the deeplink's query params on the probe URL", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://www.artsy.net/login" })

    await renderWithWrappers(
      <VanityURLPossibleRedirect slug="login" queryParams={{ redirectTo: "/framed/2026" }} />
    )

    expect(fetchMock.mock.calls[0][0]).toEqual(
      "https://www.artsy.net/login?redirectTo=%2Fframed%2F2026"
    )
  })

  it("strips param values that carry an off-site origin (token-leak guard)", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://www.artsy.net/login" })

    await renderWithWrappers(
      <VanityURLPossibleRedirect
        slug="login"
        queryParams={{
          redirectTo: "https://evil.example/steal",
          protocolRelative: "//evil.example",
          backslash: "/\\evil.example",
          scheme: "javascript:alert(1)",
          medium: "painting",
        }}
      />
    )

    // Only the benign, same-origin-safe param survives; nothing that could bounce the
    // X-Access-Token off artsy.net is forwarded.
    expect(fetchMock.mock.calls[0][0]).toEqual("https://www.artsy.net/login?medium=painting")
  })

  it("drops values that only resolve off-site after parser normalization", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://www.artsy.net/login" })

    await renderWithWrappers(
      <VanityURLPossibleRedirect
        slug="login"
        queryParams={{
          // Values arrive URL-decoded (matchRoute decodes them). A URL parser strips the
          // leading space / embedded tab before resolving, so each lands off artsy.net.
          leadingSpace: " https://evil.example", // ?x=%20https://…
          tabInPath: "/\t/evil.example", // ?x=/%09/evil.example  → //evil.example
          // Absolute but same-origin: survives (a regex guard would have dropped it).
          sameOrigin: "https://www.artsy.net/about",
        }}
      />
    )

    const probeURL = fetchMock.mock.calls[0][0] as string
    expect(probeURL).not.toContain("evil.example")
    expect(probeURL).toContain("sameOrigin=")
  })

  it("re-appends a hash fragment rather than emitting it as a query param", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://www.artsy.net/page" })

    await renderWithWrappers(
      <VanityURLPossibleRedirect
        slug="page"
        queryParams={{ foo: "bar", hashFragment: "section" }}
      />
    )

    expect(fetchMock.mock.calls[0][0]).toEqual("https://www.artsy.net/page?foo=bar#section")
  })

  it("navigates to the native route Force redirects the authed probe to", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://www.artsy.net/artist/banksy" })

    await renderWithWrappers(
      <VanityURLPossibleRedirect slug="login" queryParams={{ redirectTo: "/artist/banksy" }} />
    )
    await waitFor(() => expect(navigate).toBeCalled())
    expect(navigate).toHaveBeenCalledWith("https://www.artsy.net/artist/banksy")
  })

  it("calls `navigate` when the redirect points to an external url", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://google.com/blah" })

    await renderWithWrappers(<VanityURLPossibleRedirect slug="test" />)
    await waitFor(() => expect(navigate).toBeCalled())
    expect(navigate).toHaveBeenCalledWith("https://google.com/blah")
  })

  it("calls `navigate` when the redirect points to a native view", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://www.artsy.net/artist/banksy" })

    await renderWithWrappers(<VanityURLPossibleRedirect slug="test" />)
    await waitFor(() => expect(navigate).toBeCalled())
    expect(navigate).toHaveBeenCalledWith("https://www.artsy.net/artist/banksy")
  })

  describe("the error page", () => {
    const openURLMock = jest.fn()
    const originalOpenURL = Linking.openURL
    beforeAll(() => {
      Linking.openURL = openURLMock
    })
    afterAll(() => {
      Linking.openURL = originalOpenURL
    })
    beforeEach(() => {
      openURLMock.mockReset()
    })

    it("shows the error page if the fetch fails", async () => {
      fetchMock.mockRejectOnce()
      await renderWithWrappers(<VanityURLPossibleRedirect slug="test-fail" />)

      await screen.findByText("We can't find that page.")
      expect(screen.getByText("We can't find that page.")).toBeOnTheScreen()
      expect(openURLMock).not.toHaveBeenCalled()

      await fireEvent.press(screen.getByText("Open in browser"))
      expect(openURLMock).toHaveBeenCalledWith("https://www.artsy.net/test-fail")
    })

    it("shows the error page if the response is not `ok`", async () => {
      fetchMockResponseOnce({ status: 404, url: "https://whatever" })
      await renderWithWrappers(<VanityURLPossibleRedirect slug="test-not-ok" />)

      await screen.findByText("We can't find that page.")
      expect(screen.getByText("We can't find that page.")).toBeOnTheScreen()
      expect(openURLMock).not.toHaveBeenCalled()

      await fireEvent.press(screen.getByText("Open in browser"))
      expect(openURLMock).toHaveBeenCalledWith("https://www.artsy.net/test-not-ok")
    })
  })

  it("shows an internal web view when there is no redirect", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://artsy.net/no-redirect" })
    await renderWithWrappers(<VanityURLPossibleRedirect slug="no-redirect" />)

    await waitFor(() => expect(screen.getAllByTestId("ArtsyWebViewPage")).toHaveLength(1))
    expect(screen.getByTestId("ArtsyWebViewPage")).toHaveTextContent(
      "https://artsy.net/no-redirect"
    )
  })

  it("shows an internal web view when there is a redirect to a page that is supposed to be shown in a web view", async () => {
    fetchMockResponseOnce({ status: 200, url: "https://artsy.net/categories" })
    await renderWithWrappers(<VanityURLPossibleRedirect slug="genes" />)

    await waitFor(() => expect(screen.getAllByTestId("ArtsyWebViewPage")).toHaveLength(1))
    expect(screen.getByTestId("ArtsyWebViewPage")).toHaveTextContent("https://artsy.net/categories")
  })
})
