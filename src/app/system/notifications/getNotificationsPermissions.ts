import notifee, { AuthorizationStatus } from "@notifee/react-native"

export enum PushAuthorizationStatus {
  NotDetermined = "notDetermined",
  Authorized = "authorized",
  Denied = "denied",
}

export const getNotificationPermissionsStatus = async (): Promise<PushAuthorizationStatus> => {
  try {
    const settings = await notifee.getNotificationSettings()

    switch (settings.authorizationStatus) {
      case AuthorizationStatus.DENIED:
        return PushAuthorizationStatus.Denied
      case AuthorizationStatus.AUTHORIZED:
        return PushAuthorizationStatus.Authorized
      default:
        return PushAuthorizationStatus.NotDetermined
    }
  } catch (error) {
    if (__DEV__) {
      console.warn("Error getting notification permission status:", error)
    }
    return PushAuthorizationStatus.NotDetermined
  }
}

// Whether the OS will currently deliver push notifications. Provisional (iOS quiet
// notifications) counts as enabled. On Android notifee reports only AUTHORIZED/DENIED,
// which already accounts for pre-13 devices that have no runtime permission.
export const getPushNotificationsEnabled = async (): Promise<boolean> => {
  try {
    const settings = await notifee.getNotificationSettings()
    return (
      settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
      settings.authorizationStatus === AuthorizationStatus.PROVISIONAL
    )
  } catch (error) {
    if (__DEV__) {
      console.warn("Error getting notification permission status:", error)
    }
    return false
  }
}
