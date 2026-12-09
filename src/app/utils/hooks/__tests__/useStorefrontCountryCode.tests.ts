import { renderHook, waitFor } from "@testing-library/react-native"
import { useStorefrontCountryCode } from "app/utils/hooks/useStorefrontCountryCode"
import {
  getCachedStorefrontCountryCode,
  loadStorefrontCountryCode,
} from "app/utils/storefrontCountryCode"

jest.mock("app/utils/storefrontCountryCode", () => ({
  getCachedStorefrontCountryCode: jest.fn(),
  loadStorefrontCountryCode: jest.fn(),
}))

describe("useStorefrontCountryCode", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(getCachedStorefrontCountryCode).mockReturnValue(undefined)
  })

  it("returns the storefront once it has loaded", async () => {
    jest.mocked(loadStorefrontCountryCode).mockResolvedValue("CHN")

    const { result } = await renderHook(() => useStorefrontCountryCode())

    await waitFor(() => expect(result.current).toBe("CHN"))
  })

  it("returns null when the storefront is unknown", async () => {
    jest.mocked(loadStorefrontCountryCode).mockResolvedValue(null)

    const { result } = await renderHook(() => useStorefrontCountryCode())

    await waitFor(() => expect(result.current).toBeNull())
  })

  it("returns a cached storefront on the first render without another lookup", async () => {
    jest.mocked(getCachedStorefrontCountryCode).mockReturnValue("CHN")

    const { result } = await renderHook(() => useStorefrontCountryCode())

    expect(result.current).toBe("CHN")
    expect(loadStorefrontCountryCode).not.toHaveBeenCalled()
  })
})
