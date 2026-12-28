import { GlobalStore, unsafe_getPushPromptSettings } from "app/store/GlobalStore"
import {
  getNotificationPermissionsStatus,
  PushAuthorizationStatus,
} from "app/system/notifications/getNotificationsPermissions"
import { SegmentTrackingProvider } from "app/utils/track/SegmentTrackingProvider"
import { postEventToProviders } from "app/utils/track/providers"
import { useEffect } from "react"
import useAppState from "./useAppState"

// Reads the OS push permission and reports it as the `has enabled notifications`
// identify trait on every launch/foreground, plus a dated `pushPermissionStatusChanged`
// event whenever it moves off the last status we stored. Keeping the full status (rather
// than a boolean) lets analysts tell a first-time opt-in (from notDetermined) apart from
// someone re-enabling in Settings (from denied).
export const reportPushPermissionStatus = async () => {
  const status = await getNotificationPermissionsStatus()

  const enabled = status === PushAuthorizationStatus.Authorized
  SegmentTrackingProvider.identify?.(undefined, { "has enabled notifications": enabled ? 1 : 0 })

  const lastStatus = unsafe_getPushPromptSettings()?.lastPushNotificationPermissionStatus

  if (lastStatus !== status) {
    // Skip the first observation of this install: a null baseline isn't a change.
    if (lastStatus !== null && lastStatus !== undefined) {
      // TODO: type as ActionType.pushPermissionStatusChanged once @artsy/cohesion ships it.
      postEventToProviders({
        action: "pushPermissionStatusChanged",
        from: lastStatus,
        to: status,
      })
    }
    GlobalStore.actions.artsyPrefs.pushPromptLogic.setLastPushNotificationPermissionStatus(status)
  }
}

export const usePushPermissionTracking = () => {
  useEffect(() => {
    reportPushPermissionStatus()
  }, [])

  useAppState({ onForeground: reportPushPermissionStatus })
}
