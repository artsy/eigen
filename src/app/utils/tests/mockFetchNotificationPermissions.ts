import {
  getNotificationPermissionsStatus,
  getPushNotificationsEnabled,
} from "app/system/notifications/getNotificationsPermissions"

jest.mock("app/system/notifications/getNotificationsPermissions", () => ({
  getNotificationPermissionsStatus: jest.fn(),
  getPushNotificationsEnabled: jest.fn(),
  PushAuthorizationStatus: {
    NotDetermined: "notDetermined",
    Authorized: "authorized",
    Denied: "denied",
  },
}))

export const mockFetchNotificationPermissions = () => {
  return getNotificationPermissionsStatus as jest.Mock<any>
}

export const mockGetPushNotificationsEnabled = () => {
  return getPushNotificationsEnabled as jest.Mock<any>
}
