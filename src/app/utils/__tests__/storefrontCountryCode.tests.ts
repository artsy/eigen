import { act } from "@testing-library/react-native"
import { Platform } from "react-native"

// The store keeps its state for the whole app session, so each test loads fresh copies of it and
// of the modules it talks to.
const loadFresh = () => {
  let loaded!: typeof import("app/utils/storefrontCountryCode") & {
    getStorefrontCountryCode: jest.SpyInstance
    addBreadcrumb: jest.Mock
    changeAppState: (state: string) => void
    removeAppStateListener: jest.Mock
  }
  jest.isolateModules(() => {
    const { ArtsyNativeModule } = require("app/NativeModules/ArtsyNativeModule")
    const { AppState } = require("react-native")
    const { addBreadcrumb } = require("@sentry/react-native")

    let appStateListener: (state: string) => void = () => {}
    const removeAppStateListener = jest.fn()
    jest.spyOn(AppState, "addEventListener").mockImplementation((_event, listener) => {
      appStateListener = listener as (state: string) => void
      return { remove: removeAppStateListener }
    })

    loaded = {
      ...require("app/utils/storefrontCountryCode"),
      getStorefrontCountryCode: jest.spyOn(ArtsyNativeModule, "getStorefrontCountryCode"),
      addBreadcrumb,
      changeAppState: (state: string) => appStateListener(state),
      removeAppStateListener,
    }
  })
  return loaded
}

const flushPromises = () => act(() => Promise.resolve())
const advance = (ms: number) => act(async () => jest.advanceTimersByTime(ms))

describe("storefrontCountryCode", () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("is undefined until the first answer, then tells subscribers", async () => {
    const { subscribeToStorefrontCountryCode, getStorefrontCountryCodeSnapshot, ...store } =
      loadFresh()
    store.getStorefrontCountryCode.mockResolvedValue("CHN")
    const listener = jest.fn()

    subscribeToStorefrontCountryCode(listener)
    expect(getStorefrontCountryCodeSnapshot()).toBeUndefined()
    await flushPromises()

    expect(getStorefrontCountryCodeSnapshot()).toBe("CHN")
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("shares one lookup between subscribers", async () => {
    const { subscribeToStorefrontCountryCode, ...store } = loadFresh()
    store.getStorefrontCountryCode.mockResolvedValue("USA")

    subscribeToStorefrontCountryCode(jest.fn())
    subscribeToStorefrontCountryCode(jest.fn())
    await flushPromises()

    expect(store.getStorefrontCountryCode).toHaveBeenCalledTimes(1)
  })

  it("does not look up again once it has a country code", async () => {
    const { subscribeToStorefrontCountryCode, ...store } = loadFresh()
    store.getStorefrontCountryCode.mockResolvedValue("USA")
    subscribeToStorefrontCountryCode(jest.fn())
    await flushPromises()

    subscribeToStorefrontCountryCode(jest.fn())
    store.changeAppState("active")
    await flushPromises()

    expect(store.getStorefrontCountryCode).toHaveBeenCalledTimes(1)
  })

  describe("when StoreKit has no storefront yet", () => {
    it("looks again when the app comes back to the foreground", async () => {
      const { subscribeToStorefrontCountryCode, getStorefrontCountryCodeSnapshot, ...store } =
        loadFresh()
      store.getStorefrontCountryCode.mockResolvedValueOnce(null).mockResolvedValue("CHN")
      subscribeToStorefrontCountryCode(jest.fn())
      await flushPromises()
      expect(getStorefrontCountryCodeSnapshot()).toBeNull()

      store.changeAppState("active")
      await flushPromises()

      expect(getStorefrontCountryCodeSnapshot()).toBe("CHN")
    })

    it("gives up after a timeout and leaves a breadcrumb when the lookup hangs", async () => {
      jest.useFakeTimers()
      const { subscribeToStorefrontCountryCode, getStorefrontCountryCodeSnapshot, ...store } =
        loadFresh()
      store.getStorefrontCountryCode.mockReturnValue(new Promise<string | null>(() => {}))
      subscribeToStorefrontCountryCode(jest.fn())
      await flushPromises()
      expect(getStorefrontCountryCodeSnapshot()).toBeUndefined()

      await advance(5000)

      expect(getStorefrontCountryCodeSnapshot()).toBeNull()
      expect(store.addBreadcrumb).toHaveBeenCalledWith(
        expect.objectContaining({ message: "Storefront lookup timed out" })
      )
      jest.useRealTimers()
    })

    it("keeps a late answer that arrives after the timeout", async () => {
      jest.useFakeTimers()
      const { subscribeToStorefrontCountryCode, getStorefrontCountryCodeSnapshot, ...store } =
        loadFresh()
      let resolveLookup!: (code: string | null) => void
      store.getStorefrontCountryCode.mockReturnValue(
        new Promise<string | null>((resolve) => {
          resolveLookup = resolve
        })
      )
      subscribeToStorefrontCountryCode(jest.fn())
      await flushPromises()

      await advance(5000)
      expect(getStorefrontCountryCodeSnapshot()).toBeNull()

      resolveLookup("CHN")
      await flushPromises()

      expect(getStorefrontCountryCodeSnapshot()).toBe("CHN")
      jest.useRealTimers()
    })

    it("stops looking once the last subscriber leaves", async () => {
      const { subscribeToStorefrontCountryCode, ...store } = loadFresh()
      store.getStorefrontCountryCode.mockResolvedValue(null)
      const unsubscribe = subscribeToStorefrontCountryCode(jest.fn())
      await flushPromises()

      unsubscribe()
      await flushPromises()

      expect(store.getStorefrontCountryCode).toHaveBeenCalledTimes(1)
      expect(store.removeAppStateListener).toHaveBeenCalledTimes(1)
    })
  })

  it("treats a failed lookup as unknown and leaves a breadcrumb", async () => {
    const { subscribeToStorefrontCountryCode, getStorefrontCountryCodeSnapshot, ...store } =
      loadFresh()
    store.getStorefrontCountryCode.mockRejectedValue(new Error("StoreKit unavailable"))

    subscribeToStorefrontCountryCode(jest.fn())
    await flushPromises()

    expect(getStorefrontCountryCodeSnapshot()).toBeNull()
    expect(store.addBreadcrumb).toHaveBeenCalledWith(
      expect.objectContaining({ message: "Storefront lookup failed" })
    )
  })

  it("answers unknown straight away on Android without looking anything up", async () => {
    const { subscribeToStorefrontCountryCode, getStorefrontCountryCodeSnapshot, ...store } =
      loadFresh()
    jest.replaceProperty(Platform, "OS", "android")

    subscribeToStorefrontCountryCode(jest.fn())
    await flushPromises()

    expect(getStorefrontCountryCodeSnapshot()).toBeNull()
    expect(store.getStorefrontCountryCode).not.toHaveBeenCalled()
  })
})
