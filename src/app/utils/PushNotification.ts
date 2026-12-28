import AsyncStorage from "@react-native-async-storage/async-storage"
import { captureMessage } from "@sentry/react-native"
import { LegacyNativeModules } from "app/NativeModules/LegacyNativeModules"
import { getCurrentEmissionState, unsafe__getEnvironment } from "app/store/GlobalStore"
import { Platform } from "react-native"
import DeviceInfo from "react-native-device-info"

export const PUSH_NOTIFICATION_TOKEN = "PUSH_NOTIFICATION_TOKEN"

/**
 * Saves the push notification token to the server
 * @param token - The push notification token to save
 * @returns True if the token was saved successfully, false otherwise
 */
export const saveToken = async (token: string) => {
  const { authenticationToken, userAgent } = getCurrentEmissionState()

  const lastToken = await AsyncStorage.getItem(PUSH_NOTIFICATION_TOKEN)

  if (lastToken === token) {
    if (__DEV__) {
      console.log(`Push notification token ${token} already saved`)
    }
    return true
  }

  // Check for valid authentication token before proceeding
  if (!authenticationToken) {
    if (__DEV__) {
      console.warn(`Cannot save push token: No authentication token available`)
    } else {
      captureMessage(
        `Error saving push notification token: No authentication token available`,
        "error"
      )
    }
    return false
  }

  const environment = unsafe__getEnvironment()
  const url = environment.gravityURL + "/api/v1/device"
  const name = DeviceInfo.getDeviceId() || DeviceInfo.getDeviceNameSync()

  const production = environment.env === "production"

  const body = JSON.stringify({
    name,
    token,
    // iOS: real bundle id, required to match the APNs topic. Android: FCM ignores it, so keep the
    // hardcoded id Pulse looks devices up by (real id is net.artsy.app, which Pulse wouldn't find).
    app_id: Platform.OS === "ios" ? DeviceInfo.getBundleId() : "net.artsy.artsy",
    platform: Platform.OS,
    production,
  })

  const headers = {
    "Content-Type": "application/json",
    "X-ACCESS-TOKEN": authenticationToken,
    "User-Agent": userAgent,
  }

  const request = new Request(url, { method: "POST", body, headers })

  let response

  try {
    const res = await fetch(request)
    await AsyncStorage.setItem(PUSH_NOTIFICATION_TOKEN, token)

    response = await res.json()
  } catch (error) {
    if (__DEV__) {
      console.warn(`error`, error)
    } else {
      captureMessage(`Error saving push notification token: ${error}`, "error")
    }
    // Return false when fetch request fails
    return false
  }

  // Ensure response exists before checking status
  if (!response || response.status < 200 || response.status > 299 || response.error) {
    if (__DEV__) {
      console.warn(
        `New Push Token ${token} was NOT saved`,
        response?.error || "No response received"
      )
    }
    return false
  }

  if (__DEV__) {
    console.log(`New Push Token ${token} saved!`)
  }

  return true
}

/**
 * Deletes the device's push notification token from the server, so stale tokens
 * (e.g. from logged-out test accounts) don't accumulate against the user.
 * @returns True if the token was deleted (or there was nothing to delete), false on failure
 */
export const deleteToken = async () => {
  // The whole body is guarded: sign-out awaits this before clearing storage, so a
  // throw here (e.g. a rejected AsyncStorage read) must not block sign-out.
  try {
    let token = await AsyncStorage.getItem(PUSH_NOTIFICATION_TOKEN)

    // On iOS the device is also registered natively (independent of saveToken), so
    // AsyncStorage can be empty while Gravity still has the device. Fall back to the
    // natively-stored APNs token so it still gets cleaned up.
    if (!token && Platform.OS === "ios") {
      token = await LegacyNativeModules.ArtsyNativeModule.getPushToken()
    }

    if (!token) {
      return true
    }

    const { authenticationToken, userAgent } = getCurrentEmissionState()

    if (!authenticationToken) {
      if (__DEV__) {
        console.warn(`Cannot delete push token: No authentication token available`)
      } else {
        captureMessage(
          `Error deleting push notification token: No authentication token available`,
          "error"
        )
      }
      return false
    }

    const environment = unsafe__getEnvironment()
    const url = `${environment.gravityURL}/api/v1/device/${encodeURIComponent(token)}`

    const headers = {
      "Content-Type": "application/json",
      "X-ACCESS-TOKEN": authenticationToken,
      "User-Agent": userAgent,
    }

    const request = new Request(url, { method: "DELETE", headers })

    // RN's Android OkHttp client has no request timeout, so a stalled connection
    // would hang this request forever — and sign-out awaits it before clearing
    // storage, trapping the user signed in. Abort after a few seconds instead.
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)

    let response
    try {
      response = await fetch(request, { signal: controller.signal })
    } finally {
      clearTimeout(timeout)
    }

    // fetch only rejects on network errors, so an HTTP error (401/404/500) lands here.
    if (!response.ok) {
      if (__DEV__) {
        console.warn(`Push Token ${token} was NOT deleted`, response.status)
      } else if (response.status !== 401 && response.status !== 403) {
        // Sign-out on a dead session (expired token, account deletion) makes this
        // 401/403 by design — a known gap, not worth Sentry error noise.
        captureMessage(`Error deleting push notification token: ${response.status}`, "error")
      }
      return false
    }

    await AsyncStorage.removeItem(PUSH_NOTIFICATION_TOKEN)

    if (__DEV__) {
      console.log(`Push Token ${token} deleted!`)
    }

    return true
  } catch (error) {
    if (__DEV__) {
      console.warn(`error`, error)
    } else {
      // A rejected/aborted fetch here is usually just an offline sign-out, which is
      // normal — report at "warning" so it isn't treated as an error.
      captureMessage(`Error deleting push notification token: ${error}`, "warning")
    }
    return false
  }
}
