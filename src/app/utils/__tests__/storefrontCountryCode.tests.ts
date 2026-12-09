// The lookup is cached per app session, so each test loads fresh copies of the module and of the
// native module it calls.
const loadFresh = () => {
  let loaded!: typeof import("app/utils/storefrontCountryCode") & {
    getStorefrontCountryCode: jest.SpyInstance
  }
  jest.isolateModules(() => {
    const { ArtsyNativeModule } = require("app/NativeModules/ArtsyNativeModule")
    loaded = {
      ...require("app/utils/storefrontCountryCode"),
      getStorefrontCountryCode: jest.spyOn(ArtsyNativeModule, "getStorefrontCountryCode"),
    }
  })
  return loaded
}

describe("storefrontCountryCode", () => {
  it("returns and caches the App Store country code", async () => {
    const { loadStorefrontCountryCode, getCachedStorefrontCountryCode, getStorefrontCountryCode } =
      loadFresh()
    getStorefrontCountryCode.mockResolvedValue("CHN")

    expect(getCachedStorefrontCountryCode()).toBeUndefined()
    await expect(loadStorefrontCountryCode()).resolves.toBe("CHN")
    expect(getCachedStorefrontCountryCode()).toBe("CHN")
  })

  it("returns null when the lookup fails", async () => {
    const { loadStorefrontCountryCode, getCachedStorefrontCountryCode, getStorefrontCountryCode } =
      loadFresh()
    getStorefrontCountryCode.mockRejectedValue(new Error("StoreKit unavailable"))

    await expect(loadStorefrontCountryCode()).resolves.toBeNull()
    expect(getCachedStorefrontCountryCode()).toBeUndefined()
  })

  it("looks the storefront up again after an unknown answer", async () => {
    const { loadStorefrontCountryCode, getStorefrontCountryCode } = loadFresh()
    getStorefrontCountryCode.mockResolvedValueOnce(null).mockResolvedValueOnce("CHN")

    await expect(loadStorefrontCountryCode()).resolves.toBeNull()
    await expect(loadStorefrontCountryCode()).resolves.toBe("CHN")
    expect(getStorefrontCountryCode).toHaveBeenCalledTimes(2)
  })

  it("shares one lookup between callers that ask at the same time", async () => {
    const { loadStorefrontCountryCode, getStorefrontCountryCode } = loadFresh()
    getStorefrontCountryCode.mockResolvedValue("USA")

    const results = await Promise.all([loadStorefrontCountryCode(), loadStorefrontCountryCode()])

    expect(results).toEqual(["USA", "USA"])
    expect(getStorefrontCountryCode).toHaveBeenCalledTimes(1)
  })
})
