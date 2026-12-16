import { renderHook } from "@testing-library/react-native"
import { useAIContentStatus, useIsAIContentEnabled } from "app/utils/hooks/useIsAIContentEnabled"
import { useStorefrontCountryCode } from "app/utils/hooks/useStorefrontCountryCode"

jest.mock("app/utils/hooks/useStorefrontCountryCode", () => ({
  useStorefrontCountryCode: jest.fn(),
}))

describe("useAIContentStatus", () => {
  it.each([
    { storefront: undefined, expected: "loading" },
    { storefront: "CHN", expected: "blocked" },
    { storefront: "USA", expected: "enabled" },
    { storefront: null, expected: "enabled" },
  ])("is $expected when the storefront is $storefront", async ({ storefront, expected }) => {
    jest.mocked(useStorefrontCountryCode).mockReturnValue(storefront)

    const { result } = await renderHook(() => useAIContentStatus())

    expect(result.current).toBe(expected)
  })

  it("only enables AI content once the storefront is known and allowed", async () => {
    jest.mocked(useStorefrontCountryCode).mockReturnValue(undefined)
    const { result, rerender } = await renderHook(() => useIsAIContentEnabled())
    expect(result.current).toBe(false)

    jest.mocked(useStorefrontCountryCode).mockReturnValue("USA")
    await rerender({})
    expect(result.current).toBe(true)
  })
})
