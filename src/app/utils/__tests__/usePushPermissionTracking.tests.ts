import { act, renderHook, waitFor } from "@testing-library/react-native"
import { __globalStoreTestUtils__, GlobalStore, GlobalStoreProvider } from "app/store/GlobalStore"
import { PushAuthorizationStatus } from "app/system/notifications/getNotificationsPermissions"
import { mockPostEventToProviders } from "app/utils/tests/globallyMockedStuff"
import { mockTryGetNotificationPermissionsStatus } from "app/utils/tests/mockFetchNotificationPermissions"
import { SegmentTrackingProvider } from "app/utils/track/SegmentTrackingProvider"
import useAppState from "app/utils/useAppState"
import {
  reportPushPermissionStatus,
  usePushPermissionTracking,
} from "app/utils/usePushPermissionTracking"

jest.mock("app/utils/useAppState")

const mockStatus = mockTryGetNotificationPermissionsStatus()
const mockUseAppState = useAppState as jest.Mock

let identifySpy: jest.SpyInstance

beforeEach(() => {
  mockStatus.mockClear()
  mockUseAppState.mockClear()
  identifySpy = jest.spyOn(SegmentTrackingProvider, "identify").mockImplementation(() => undefined)
})

afterEach(() => {
  identifySpy.mockRestore()
})

const injectLastStatus = (lastPushNotificationPermissionStatus: PushAuthorizationStatus | null) => {
  __globalStoreTestUtils__?.injectState({
    artsyPrefs: { pushPromptLogic: { lastPushNotificationPermissionStatus } },
  })
}

const storedStatus = () =>
  __globalStoreTestUtils__?.getCurrentState().artsyPrefs.pushPromptLogic
    .lastPushNotificationPermissionStatus

describe("reportPushPermissionStatus", () => {
  it("identifies the trait as 1 when authorized", async () => {
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await reportPushPermissionStatus()

    expect(identifySpy).toHaveBeenCalledWith(undefined, { "has enabled notifications": 1 })
  })

  it("identifies the trait as 0 when denied", async () => {
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Denied)

    await reportPushPermissionStatus()

    expect(identifySpy).toHaveBeenCalledWith(undefined, { "has enabled notifications": 0 })
  })

  it("identifies the trait as 0 when not yet determined", async () => {
    mockStatus.mockResolvedValue(PushAuthorizationStatus.NotDetermined)

    await reportPushPermissionStatus()

    expect(identifySpy).toHaveBeenCalledWith(undefined, { "has enabled notifications": 0 })
  })

  it("stores the status but emits no event on the first report", async () => {
    injectLastStatus(null)
    mockStatus.mockResolvedValue(PushAuthorizationStatus.NotDetermined)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).not.toHaveBeenCalled()
    expect(storedStatus()).toBe(PushAuthorizationStatus.NotDetermined)
  })

  it("labels a first-time opt-in as coming from notDetermined", async () => {
    injectLastStatus(PushAuthorizationStatus.NotDetermined)
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).toHaveBeenCalledWith({
      action: "pushPermissionStatusChanged",
      previous_status: PushAuthorizationStatus.NotDetermined,
      status: PushAuthorizationStatus.Authorized,
    })
    expect(storedStatus()).toBe(PushAuthorizationStatus.Authorized)
  })

  it("labels a Settings re-enable as coming from denied", async () => {
    injectLastStatus(PushAuthorizationStatus.Denied)
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).toHaveBeenCalledWith({
      action: "pushPermissionStatusChanged",
      previous_status: PushAuthorizationStatus.Denied,
      status: PushAuthorizationStatus.Authorized,
    })
    expect(storedStatus()).toBe(PushAuthorizationStatus.Authorized)
  })

  it("emits a change event when the permission is turned off", async () => {
    injectLastStatus(PushAuthorizationStatus.Authorized)
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Denied)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).toHaveBeenCalledWith({
      action: "pushPermissionStatusChanged",
      previous_status: PushAuthorizationStatus.Authorized,
      status: PushAuthorizationStatus.Denied,
    })
    expect(storedStatus()).toBe(PushAuthorizationStatus.Denied)
  })

  it("does nothing when the status is unchanged", async () => {
    injectLastStatus(PushAuthorizationStatus.Authorized)
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await reportPushPermissionStatus()

    expect(identifySpy).not.toHaveBeenCalled()
    expect(mockPostEventToProviders).not.toHaveBeenCalled()
  })

  it("skips the report when the OS read fails", async () => {
    injectLastStatus(PushAuthorizationStatus.Authorized)
    mockStatus.mockResolvedValue(null)

    await reportPushPermissionStatus()

    expect(identifySpy).not.toHaveBeenCalled()
    expect(mockPostEventToProviders).not.toHaveBeenCalled()
    expect(storedStatus()).toBe(PushAuthorizationStatus.Authorized)
  })
})

describe("usePushPermissionTracking", () => {
  it("reports on mount and again when the app returns to the foreground", async () => {
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await renderHook(() => usePushPermissionTracking(), { wrapper: GlobalStoreProvider })
    await waitFor(() => expect(mockStatus).toHaveBeenCalledTimes(1))

    await act(async () => {
      await mockUseAppState.mock.lastCall?.[0].onForeground()
    })

    expect(mockStatus).toHaveBeenCalledTimes(2)
  })

  it("waits for the persisted store to hydrate before the launch report", async () => {
    __globalStoreTestUtils__?.injectState({ sessionState: { isHydrated: false } })
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await renderHook(() => usePushPermissionTracking(), { wrapper: GlobalStoreProvider })
    expect(mockStatus).not.toHaveBeenCalled()

    await act(async () => {
      GlobalStore.actions.setSessionState({ isHydrated: true })
    })

    expect(mockStatus).toHaveBeenCalledTimes(1)
  })
})
