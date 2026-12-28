import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { PushAuthorizationStatus } from "app/system/notifications/getNotificationsPermissions"
import { mockPostEventToProviders } from "app/utils/tests/globallyMockedStuff"
import { mockFetchNotificationPermissions } from "app/utils/tests/mockFetchNotificationPermissions"
import { SegmentTrackingProvider } from "app/utils/track/SegmentTrackingProvider"
import { reportPushPermissionStatus } from "app/utils/usePushPermissionTracking"

const mockStatus = mockFetchNotificationPermissions()

describe("reportPushPermissionStatus", () => {
  let identifySpy: jest.SpyInstance

  beforeEach(() => {
    identifySpy = jest
      .spyOn(SegmentTrackingProvider, "identify")
      .mockImplementation(() => undefined)
  })

  afterEach(() => {
    identifySpy.mockRestore()
  })

  const lastStatus = () =>
    __globalStoreTestUtils__?.getCurrentState().artsyPrefs.pushPromptLogic
      .lastPushNotificationPermissionStatus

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
    __globalStoreTestUtils__?.injectState({
      artsyPrefs: { pushPromptLogic: { lastPushNotificationPermissionStatus: null } },
    })
    mockStatus.mockResolvedValue(PushAuthorizationStatus.NotDetermined)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).not.toHaveBeenCalled()
    expect(lastStatus()).toBe(PushAuthorizationStatus.NotDetermined)
  })

  it("labels a first-time opt-in as coming from notDetermined", async () => {
    __globalStoreTestUtils__?.injectState({
      artsyPrefs: {
        pushPromptLogic: {
          lastPushNotificationPermissionStatus: PushAuthorizationStatus.NotDetermined,
        },
      },
    })
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).toHaveBeenCalledWith({
      action: "pushPermissionStatusChanged",
      from: PushAuthorizationStatus.NotDetermined,
      to: PushAuthorizationStatus.Authorized,
    })
    expect(lastStatus()).toBe(PushAuthorizationStatus.Authorized)
  })

  it("labels a Settings re-enable as coming from denied", async () => {
    __globalStoreTestUtils__?.injectState({
      artsyPrefs: {
        pushPromptLogic: { lastPushNotificationPermissionStatus: PushAuthorizationStatus.Denied },
      },
    })
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).toHaveBeenCalledWith({
      action: "pushPermissionStatusChanged",
      from: PushAuthorizationStatus.Denied,
      to: PushAuthorizationStatus.Authorized,
    })
    expect(lastStatus()).toBe(PushAuthorizationStatus.Authorized)
  })

  it("emits a dated change event when the status flips off", async () => {
    __globalStoreTestUtils__?.injectState({
      artsyPrefs: {
        pushPromptLogic: {
          lastPushNotificationPermissionStatus: PushAuthorizationStatus.Authorized,
        },
      },
    })
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Denied)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).toHaveBeenCalledWith({
      action: "pushPermissionStatusChanged",
      from: PushAuthorizationStatus.Authorized,
      to: PushAuthorizationStatus.Denied,
    })
    expect(lastStatus()).toBe(PushAuthorizationStatus.Denied)
  })

  it("does not emit when the status is unchanged", async () => {
    __globalStoreTestUtils__?.injectState({
      artsyPrefs: {
        pushPromptLogic: {
          lastPushNotificationPermissionStatus: PushAuthorizationStatus.Authorized,
        },
      },
    })
    mockStatus.mockResolvedValue(PushAuthorizationStatus.Authorized)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).not.toHaveBeenCalled()
  })
})
