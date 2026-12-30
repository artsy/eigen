import notifee, { AuthorizationStatus } from "@notifee/react-native"

export enum PushAuthorizationStatus {
  NotDetermined = "notDetermined",
  Authorized = "authorized",
  Denied = "denied",
}

// Returns null when the OS read fails, so callers can skip rather than treat a transient
// failure as a real status.
export const tryGetNotificationPermissionsStatus =
  async (): Promise<PushAuthorizationStatus | null> => {
    try {
      const settings = await notifee.getNotificationSettings()

      switch (settings.authorizationStatus) {
        case AuthorizationStatus.DENIED:
          return PushAuthorizationStatus.Denied
        // Provisional (iOS quiet notifications) still delivers, so count it as authorized.
        case AuthorizationStatus.AUTHORIZED:
        case AuthorizationStatus.PROVISIONAL:
          return PushAuthorizationStatus.Authorized
        default:
          return PushAuthorizationStatus.NotDetermined
      }
    } catch (error) {
      if (__DEV__) {
        console.warn("Error getting notification permission status:", error)
      }
      return null
    }
  }

export const getNotificationPermissionsStatus = async (): Promise<PushAuthorizationStatus> =>
  (await tryGetNotificationPermissionsStatus()) ?? PushAuthorizationStatus.NotDetermined
