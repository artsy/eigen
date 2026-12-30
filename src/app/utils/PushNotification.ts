import AsyncStorage from "@react-native-async-storage/async-storage"
import messaging from "@react-native-firebase/messaging"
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

// getToken() returns the cached token immediately in the common case, but can fall back to an
// FCM registration request with no timeout of its own. signOut awaits deleteToken before
// clearing data, so bound the read to keep a slow/offline token fetch from stalling sign-out.
const GET_TOKEN_TIMEOUT_MS = 3000

const getLiveFCMToken = async (): Promise<string | null> => {
  let timeout: ReturnType<typeof setTimeout> | undefined
  const timedOut = new Promise<null>((resolve) => {
    timeout = setTimeout(() => resolve(null), GET_TOKEN_TIMEOUT_MS)
  })
  try {
    return await Promise.race([
      messaging()
        .getToken()
        .catch(() => null),
      timedOut,
    ])
  } finally {
    if (timeout) {
      clearTimeout(timeout)
    }
  }
}

export const deleteToken = async () => {
  try {
    let token: string | null
    if (Platform.OS === "android") {
      // The live FCM token is authoritative; AsyncStorage is cleared on sign-out and goes
      // stale across reinstalls/token refreshes, which left devices undeleted in Gravity.
      token = await getLiveFCMToken()
      if (!token) {
        token = await AsyncStorage.getItem(PUSH_NOTIFICATION_TOKEN)
      }
    } else {
      token = await AsyncStorage.getItem(PUSH_NOTIFICATION_TOKEN)
      if (!token) {
        token = await LegacyNativeModules.ArtsyNativeModule.getPushToken()
      }
    }

    if (!token) {
      if (__DEV__) {
        console.warn("Cannot delete push token: no token found")
      }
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
      captureMessage(`Error deleting push notification token: ${error}`, "warning")
    }
    return false
  }
}
