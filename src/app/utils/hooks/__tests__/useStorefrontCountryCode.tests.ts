import { renderHook } from "@testing-library/react-native"
import { useDevToggle } from "app/utils/hooks/useDevToggle"
import { useStorefrontCountryCode } from "app/utils/hooks/useStorefrontCountryCode"
import {
  getStorefrontCountryCodeSnapshot,
  subscribeToStorefrontCountryCode,
} from "app/utils/storefrontCountryCode"

jest.mock("app/utils/storefrontCountryCode", () => ({
  getStorefrontCountryCodeSnapshot: jest.fn(),
  subscribeToStorefrontCountryCode: jest.fn(() => jest.fn()),
}))

jest.mock("app/utils/hooks/useDevToggle", () => ({ useDevToggle: jest.fn() }))

describe("useStorefrontCountryCode", () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(useDevToggle).mockReturnValue(false)
  })

  it.each([undefined, null, "CHN"])("returns %s from the store", async (value) => {
    jest.mocked(getStorefrontCountryCodeSnapshot).mockReturnValue(value)

    const { result } = await renderHook(() => useStorefrontCountryCode())

    expect(result.current).toBe(value)
  })

  it("returns CHN when the simulate-China dev toggle is on", async () => {
    jest.mocked(getStorefrontCountryCodeSnapshot).mockReturnValue("USA")
    jest.mocked(useDevToggle).mockReturnValue(true)

    const { result } = await renderHook(() => useStorefrontCountryCode())

    expect(result.current).toBe("CHN")
  })

  it("subscribes while mounted and unsubscribes on unmount", async () => {
    const unsubscribe = jest.fn()
    jest.mocked(subscribeToStorefrontCountryCode).mockReturnValue(unsubscribe)

    const { unmount } = await renderHook(() => useStorefrontCountryCode())
    expect(subscribeToStorefrontCountryCode).toHaveBeenCalledTimes(1)

    await unmount()
    expect(unsubscribe).toHaveBeenCalledTimes(1)
  })
})
