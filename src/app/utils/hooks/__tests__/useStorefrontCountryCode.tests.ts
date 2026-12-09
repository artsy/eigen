import { renderHook } from "@testing-library/react-native"
import { useStorefrontCountryCode } from "app/utils/hooks/useStorefrontCountryCode"
import {
  getStorefrontCountryCodeSnapshot,
  subscribeToStorefrontCountryCode,
} from "app/utils/storefrontCountryCode"

jest.mock("app/utils/storefrontCountryCode", () => ({
  getStorefrontCountryCodeSnapshot: jest.fn(),
  subscribeToStorefrontCountryCode: jest.fn(() => jest.fn()),
}))

describe("useStorefrontCountryCode", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it.each([undefined, null, "CHN"])("returns %s from the store", async (value) => {
    jest.mocked(getStorefrontCountryCodeSnapshot).mockReturnValue(value)

    const { result } = await renderHook(() => useStorefrontCountryCode())

    expect(result.current).toBe(value)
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
