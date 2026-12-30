import AsyncStorage from "@react-native-async-storage/async-storage"
import messaging from "@react-native-firebase/messaging"
import { LegacyNativeModules } from "app/NativeModules/LegacyNativeModules"
import { getCurrentEmissionState, unsafe__getEnvironment } from "app/store/GlobalStore"
import { deleteToken, saveToken, PUSH_NOTIFICATION_TOKEN } from "app/utils/PushNotification"
import { Platform } from "react-native"
import DeviceInfo from "react-native-device-info"

jest.mock("@sentry/react-native", () => ({
  captureMessage: jest.fn(),
}))

jest.mock("react-native-device-info", () => ({
  getDeviceId: jest.fn(),
  getDeviceNameSync: jest.fn(),
  getBundleId: jest.fn(),
}))

jest.mock("app/store/GlobalStore", () => ({
  getCurrentEmissionState: jest.fn(),
  unsafe__getEnvironment: jest.fn(),
}))

global.Request = jest.fn().mockImplementation((url, options) => ({
  url,
  ...options,
}))

describe("PushNotification", () => {
  const mockGetCurrentEmissionState = getCurrentEmissionState as jest.Mock
  const mockUnsafe__getEnvironment = unsafe__getEnvironment as jest.Mock
  const mockGetDeviceId = DeviceInfo.getDeviceId as jest.Mock
  const mockGetDeviceNameSync = DeviceInfo.getDeviceNameSync as jest.Mock
  const mockGetBundleId = DeviceInfo.getBundleId as jest.Mock
  const mockFetch = fetch as jest.Mock
  const mockGetToken = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    Platform.OS = "android"
    ;(messaging as unknown as jest.Mock).mockReturnValue({ getToken: mockGetToken })
    // Default: no live FCM token, so Android deletion falls back to AsyncStorage.
    mockGetToken.mockResolvedValue(null)

    // Default mocks
    mockUnsafe__getEnvironment.mockReturnValue({
      gravityURL: "https://api.artsy.net",
      env: "staging",
    })
    mockGetCurrentEmissionState.mockReturnValue({
      authenticationToken: "mock-auth-token",
      userAgent: "mock-user-agent",
    })
    mockGetDeviceId.mockReturnValue("mock-device-id")
    mockGetDeviceNameSync.mockReturnValue("Mock Device")
    mockGetBundleId.mockReturnValue("net.artsy.artsy")
  })

  describe("saveToken", () => {
    afterEach(async () => {
      await AsyncStorage.clear()
    })

    it("should save token successfully in production", async () => {
      const mockToken = "new-mock-token"
      mockUnsafe__getEnvironment.mockReturnValue({
        gravityURL: "https://api.artsy.net",
        env: "production",
      })

      mockFetch.mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: 200 }),
      })

      const result = await saveToken(mockToken)

      expect(result).toBe(true)
      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            name: "mock-device-id",
            token: mockToken,
            app_id: "net.artsy.artsy",
            platform: "android",
            production: true,
          }),
          headers: {
            "Content-Type": "application/json",
            "X-ACCESS-TOKEN": "mock-auth-token",
            "User-Agent": "mock-user-agent",
          },
        })
      )
    })

    it("registers iOS under the running build's real bundle id", async () => {
      Platform.OS = "ios"
      const mockToken = "qa-build-token"
      mockGetBundleId.mockReturnValue("net.artsy.qa")

      mockFetch.mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: 200 }),
      })

      await saveToken(mockToken)

      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.stringContaining('"app_id":"net.artsy.qa"'),
        })
      )
    })

    it("registers Android under net.artsy.artsy so Pulse can find the device", async () => {
      Platform.OS = "android"
      const mockToken = "android-token"
      mockGetBundleId.mockReturnValue("net.artsy.app")

      mockFetch.mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: 200 }),
      })

      await saveToken(mockToken)

      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.stringContaining('"app_id":"net.artsy.artsy"'),
        })
      )
    })

    it("should use test device name when __TEST__ is true", async () => {
      const mockToken = "test-token"

      mockFetch.mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: 200 }),
      })

      await saveToken(mockToken)

      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.stringContaining('"name":"mock-device-id"'),
        })
      )
    })

    it("should use device name sync when device id is null", async () => {
      const mockToken = "test-token"
      mockGetDeviceId.mockReturnValue(null)

      mockFetch.mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: 200 }),
      })

      await saveToken(mockToken)

      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.stringContaining('"name":"Mock Device"'),
        })
      )
    })

    it("should handle API error response", async () => {
      const mockToken = "error-token"

      mockFetch.mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: 400, error: "Bad request" }),
      })

      const result = await saveToken(mockToken)

      expect(result).toBe(false)
    })

    it("should handle response with error field but no status", async () => {
      const mockToken = "error-field-token"

      mockFetch.mockResolvedValue({
        json: jest.fn().mockResolvedValue({ error: "Something went wrong" }),
      })

      const result = await saveToken(mockToken)

      expect(result).toBe(false)
    })

    it("should handle network error", async () => {
      const mockToken = "network-error-token"
      const mockError = new Error("Network error")

      mockFetch.mockRejectedValue(mockError)

      const result = await saveToken(mockToken)

      expect(result).toBe(false)
    })

    it("should handle staging environment as non-production", async () => {
      const mockToken = "staging-token"
      mockUnsafe__getEnvironment.mockReturnValue({
        gravityURL: "https://api.artsy.net",
        env: "staging",
      })

      mockFetch.mockResolvedValue({
        json: jest.fn().mockResolvedValue({ status: 200 }),
      })

      await saveToken(mockToken)

      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          body: expect.stringContaining('"production":false'),
        })
      )
    })

    it("should not save token when it is different from the last token", async () => {
      const mockToken = "old-mock-token"

      jest.spyOn(AsyncStorage, "getItem").mockResolvedValueOnce("old-mock-token")

      const result = await saveToken(mockToken)

      expect(mockFetch).not.toHaveBeenCalled()

      expect(result).toBe(true)
    })
  })

  describe("deleteToken", () => {
    afterEach(async () => {
      jest.useRealTimers()
      await AsyncStorage.clear()
    })

    it("deletes the stored token from the server and clears it locally", async () => {
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "stored-token")
      mockFetch.mockResolvedValue({ ok: true })

      const result = await deleteToken()

      expect(result).toBe(true)
      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "https://api.artsy.net/api/v1/device/stored-token",
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            "X-ACCESS-TOKEN": "mock-auth-token",
            "User-Agent": "mock-user-agent",
          },
        }),
        expect.objectContaining({ signal: expect.anything() })
      )
      expect(await AsyncStorage.getItem(PUSH_NOTIFICATION_TOKEN)).toBeNull()
    })

    it("url-encodes the token in the path", async () => {
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "token/with+special")
      mockFetch.mockResolvedValue({ ok: true })

      await deleteToken()

      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "https://api.artsy.net/api/v1/device/token%2Fwith%2Bspecial",
        }),
        expect.anything()
      )
    })

    it("does nothing when there is no stored token", async () => {
      const result = await deleteToken()

      expect(result).toBe(true)
      expect(mockFetch).not.toHaveBeenCalled()
    })

    it("deletes the live FCM token on Android, ignoring a stale stored token", async () => {
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "stale-stored-token")
      mockGetToken.mockResolvedValue("live-fcm-token")
      mockFetch.mockResolvedValue({ ok: true })

      await deleteToken()

      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "https://api.artsy.net/api/v1/device/live-fcm-token",
        }),
        expect.anything()
      )
    })

    it("falls back to the stored token on Android when the FCM token read fails", async () => {
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "stored-token")
      mockGetToken.mockRejectedValue(new Error("FCM unavailable"))
      mockFetch.mockResolvedValue({ ok: true })

      await deleteToken()

      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "https://api.artsy.net/api/v1/device/stored-token",
        }),
        expect.anything()
      )
    })

    it("does not let a hanging FCM token read stall sign-out", async () => {
      jest.useFakeTimers()
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "stored-token")
      // getToken never settles (e.g. an offline registration request).
      mockGetToken.mockReturnValue(new Promise(() => {}))
      mockFetch.mockResolvedValue({ ok: true })

      const resultPromise = deleteToken()
      await jest.advanceTimersByTimeAsync(3000)
      const result = await resultPromise

      expect(result).toBe(true)
      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "https://api.artsy.net/api/v1/device/stored-token",
        }),
        expect.anything()
      )
    })

    it("does not call the server when there is no authentication token", async () => {
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "stored-token")
      mockGetCurrentEmissionState.mockReturnValue({
        authenticationToken: "",
        userAgent: "mock-user-agent",
      })

      const result = await deleteToken()

      expect(result).toBe(false)
      expect(mockFetch).not.toHaveBeenCalled()
    })

    it("returns false and keeps the token on network error", async () => {
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "stored-token")
      mockFetch.mockRejectedValue(new Error("Network error"))

      const result = await deleteToken()

      expect(result).toBe(false)
      expect(await AsyncStorage.getItem(PUSH_NOTIFICATION_TOKEN)).toBe("stored-token")
    })

    it("returns false and keeps the token on a non-2xx response", async () => {
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "stored-token")
      mockFetch.mockResolvedValue({ ok: false, status: 500 })

      const result = await deleteToken()

      expect(result).toBe(false)
      expect(await AsyncStorage.getItem(PUSH_NOTIFICATION_TOKEN)).toBe("stored-token")
    })

    it("falls back to the natively-stored token on iOS when storage is empty", async () => {
      Platform.OS = "ios"
      // Nothing in AsyncStorage, but the device registered natively. Once-only so the
      // resolved value doesn't leak into later iOS tests (clearAllMocks keeps implementations).
      ;(LegacyNativeModules.ArtsyNativeModule.getPushToken as jest.Mock).mockResolvedValueOnce(
        "native-token"
      )
      mockFetch.mockResolvedValue({ ok: true })

      const result = await deleteToken()

      expect(result).toBe(true)
      expect(mockFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          url: "https://api.artsy.net/api/v1/device/native-token",
        }),
        expect.anything()
      )
    })

    it("aborts a stalled request after the timeout so sign-out can proceed", async () => {
      jest.useFakeTimers()
      await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, "stored-token")

      // A connection that never settles until it's aborted.
      mockFetch.mockImplementation(
        (_request: Request, init: { signal: AbortSignal }) =>
          new Promise((_resolve, reject) => {
            init.signal.addEventListener("abort", () => reject(new Error("Aborted")))
          })
      )

      const resultPromise = deleteToken()

      // Advance to the abort timeout; the async variant also flushes the pre-fetch
      // awaits, so it doesn't depend on a fixed number of microtask ticks.
      await jest.advanceTimersByTimeAsync(5000)

      const result = await resultPromise

      expect(result).toBe(false)
      expect(await AsyncStorage.getItem(PUSH_NOTIFICATION_TOKEN)).toBe("stored-token")
    })
  })
})
