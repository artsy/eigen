import { GlobalStore, unsafe_getPushPromptSettings } from "app/store/GlobalStore"
import {
  PushAuthorizationStatus,
  tryGetNotificationPermissionsStatus,
} from "app/system/notifications/getNotificationsPermissions"
import { SegmentTrackingProvider } from "app/utils/track/SegmentTrackingProvider"
import { postEventToProviders } from "app/utils/track/providers"
import useAppState from "app/utils/useAppState"
import { useEffect } from "react"

// Reads the OS push permission on every launch/foreground and, only when it moves off the
// last status we stored, refreshes the `has enabled notifications` identify trait and fires
// a `pushPermissionStatusChanged` event. Keeping the full status (rather than a boolean)
// lets analysts tell a first-time opt-in (from notDetermined) apart from someone
// re-enabling in Settings (from denied).
export const reportPushPermissionStatus = async () => {
  const status = await tryGetNotificationPermissionsStatus()
  // Couldn't read the OS permission; don't report a fabricated status.
  if (status === null) {
    return
  }

  const lastStatus = unsafe_getPushPromptSettings()?.lastPushNotificationPermissionStatus
  // Unchanged since the last report — skip, so identify doesn't fire on every foreground.
  if (lastStatus === status) {
    return
  }

  const enabled = status === PushAuthorizationStatus.Authorized
  SegmentTrackingProvider.identify?.(undefined, { "has enabled notifications": enabled ? 1 : 0 })

  // Skip the first observation of this install: a null baseline isn't a transition.
  if (lastStatus !== null && lastStatus !== undefined) {
    // TODO: type as ActionType.pushPermissionStatusChanged once @artsy/cohesion ships it.
    postEventToProviders({
      action: "pushPermissionStatusChanged",
      previous_status: lastStatus,
      status,
    })
  }
  GlobalStore.actions.artsyPrefs.pushPromptLogic.setLastPushNotificationPermissionStatus(status)
}

export const usePushPermissionTracking = () => {
  // Wait for the persisted store to hydrate, otherwise the launch report reads the default
  // null lastStatus before unpersist() resolves — identifying on every cold launch, missing
  // changes made while the app was closed, and getting clobbered by rehydrate.
  const isHydrated = GlobalStore.useAppState((state) => state.sessionState.isHydrated)

  useEffect(() => {
    if (isHydrated) {
      reportPushPermissionStatus()
    }
  }, [isHydrated])

  useAppState({ onForeground: reportPushPermissionStatus })
}
