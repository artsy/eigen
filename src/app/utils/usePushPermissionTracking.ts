import { ActionType, PushPermissionStatus } from "@artsy/cohesion"
import { PushPermissionStatusChanged } from "@artsy/cohesion/dist/Schema/Events/System"
import { GlobalStore, unsafe_getPushPromptSettings } from "app/store/GlobalStore"
import {
  PushAuthorizationStatus,
  tryGetNotificationPermissionsStatus,
} from "app/system/notifications/getNotificationsPermissions"
import { SegmentTrackingProvider } from "app/utils/track/SegmentTrackingProvider"
import { postEventToProviders } from "app/utils/track/providers"
import useAppState from "app/utils/useAppState"
import { useEffect } from "react"
import { Platform } from "react-native"

const COHESION_STATUS: Record<PushAuthorizationStatus, PushPermissionStatus> = {
  [PushAuthorizationStatus.NotDetermined]: PushPermissionStatus.notDetermined,
  [PushAuthorizationStatus.Authorized]: PushPermissionStatus.authorized,
  [PushAuthorizationStatus.Denied]: PushPermissionStatus.denied,
}

// Reads the OS push permission on every launch/foreground and, only when it moves off the
// last status we stored, refreshes the `has enabled notifications` identify trait and fires
// a `pushPermissionStatusChanged` event. Keeping the full status (rather than a boolean)
// lets analysts tell a first-time opt-in (from notDetermined) apart from someone
// re-enabling in Settings (from denied).
export const reportPushPermissionStatus = async () => {
  const rawStatus = await tryGetNotificationPermissionsStatus()
  // Couldn't read the OS permission; don't report a fabricated status.
  if (rawStatus === null) {
    return
  }

  const settings = unsafe_getPushPromptSettings()
  const lastStatus = settings?.lastPushNotificationPermissionStatus

  // On Android 13+ the OS reports DENIED before the POST_NOTIFICATIONS prompt has ever been
  // shown, so treat a pre-prompt denial as notDetermined — otherwise a first-time opt-in
  // reads as denied -> authorized, the label reserved for re-enabling in Settings. Only remap
  // while there's no real baseline yet: once we've recorded an Authorized or Denied state, a
  // later Denied is a genuine transition (e.g. a previously-granted Android <13 user, who
  // never hits the prompt, turning notifications off).
  const hasNoBaseline =
    lastStatus === null ||
    lastStatus === undefined ||
    lastStatus === PushAuthorizationStatus.NotDetermined

  const status =
    Platform.OS === "android" &&
    rawStatus === PushAuthorizationStatus.Denied &&
    hasNoBaseline &&
    !settings?.pushNotificationSystemDialogSeen
      ? PushAuthorizationStatus.NotDetermined
      : rawStatus
  // Unchanged since the last report — skip, so identify doesn't fire on every foreground.
  if (lastStatus === status) {
    return
  }

  const enabled = status === PushAuthorizationStatus.Authorized
  SegmentTrackingProvider.identify?.(undefined, { "has enabled notifications": enabled ? 1 : 0 })

  // Skip the first observation of this install: a null baseline isn't a transition.
  if (lastStatus !== null && lastStatus !== undefined) {
    const event: PushPermissionStatusChanged = {
      action: ActionType.pushPermissionStatusChanged,
      previous_status: COHESION_STATUS[lastStatus],
      status: COHESION_STATUS[status],
    }
    postEventToProviders(event)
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
