import {
  getNotificationPermissionsStatus,
  tryGetNotificationPermissionsStatus,
} from "app/system/notifications/getNotificationsPermissions"

jest.mock("app/system/notifications/getNotificationsPermissions", () => ({
  getNotificationPermissionsStatus: jest.fn(),
  tryGetNotificationPermissionsStatus: jest.fn().mockResolvedValue(null),
  PushAuthorizationStatus: {
    NotDetermined: "notDetermined",
    Authorized: "authorized",
    Denied: "denied",
  },
}))

export const mockFetchNotificationPermissions = () => {
  return getNotificationPermissionsStatus as jest.Mock<any>
}

export const mockTryGetNotificationPermissionsStatus = () => {
  return tryGetNotificationPermissionsStatus as jest.Mock<any>
}
