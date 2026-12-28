import { GlobalStore, unsafe_getPushPromptSettings } from "app/store/GlobalStore"
import { getPushNotificationsEnabled } from "app/system/notifications/getNotificationsPermissions"
import { SegmentTrackingProvider } from "app/utils/track/SegmentTrackingProvider"
import { postEventToProviders } from "app/utils/track/providers"
import { useEffect } from "react"
import useAppState from "./useAppState"

// Reads the OS push permission and reports it as the `has enabled notifications`
// identify trait on every launch/foreground, plus a dated `push permission status
// changed` event whenever it flips from the last value we stored.
export const reportPushPermissionStatus = async () => {
  const enabled = await getPushNotificationsEnabled()

  SegmentTrackingProvider.identify?.(undefined, { "has enabled notifications": enabled ? 1 : 0 })

  const lastStatus = unsafe_getPushPromptSettings()?.lastPushNotificationPermissionStatus

  if (lastStatus !== enabled) {
    if (lastStatus !== null && lastStatus !== undefined) {
      postEventToProviders({
        action: "push permission status changed",
        from: lastStatus ? "authorized" : "denied",
        to: enabled ? "authorized" : "denied",
      })
    }
    GlobalStore.actions.artsyPrefs.pushPromptLogic.setLastPushNotificationPermissionStatus(enabled)
  }
}

export const usePushPermissionTracking = () => {
  useEffect(() => {
    reportPushPermissionStatus()
  }, [])

  useAppState({ onForeground: reportPushPermissionStatus })
}
