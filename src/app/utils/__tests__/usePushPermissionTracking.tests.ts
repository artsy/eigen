import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { mockPostEventToProviders } from "app/utils/tests/globallyMockedStuff"
import { mockGetPushNotificationsEnabled } from "app/utils/tests/mockFetchNotificationPermissions"
import { SegmentTrackingProvider } from "app/utils/track/SegmentTrackingProvider"
import { reportPushPermissionStatus } from "app/utils/usePushPermissionTracking"

const mockEnabled = mockGetPushNotificationsEnabled()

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

  it("identifies the trait as 1 when enabled", async () => {
    mockEnabled.mockResolvedValue(true)

    await reportPushPermissionStatus()

    expect(identifySpy).toHaveBeenCalledWith(undefined, { "has enabled notifications": 1 })
  })

  it("identifies the trait as 0 when disabled", async () => {
    mockEnabled.mockResolvedValue(false)

    await reportPushPermissionStatus()

    expect(identifySpy).toHaveBeenCalledWith(undefined, { "has enabled notifications": 0 })
  })

  it("stores the status but emits no event on the first report", async () => {
    __globalStoreTestUtils__?.injectState({
      artsyPrefs: { pushPromptLogic: { lastPushNotificationPermissionStatus: null } },
    })
    mockEnabled.mockResolvedValue(true)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).not.toHaveBeenCalled()
    expect(lastStatus()).toBe(true)
  })

  it("emits a dated change event when the status flips off", async () => {
    __globalStoreTestUtils__?.injectState({
      artsyPrefs: { pushPromptLogic: { lastPushNotificationPermissionStatus: true } },
    })
    mockEnabled.mockResolvedValue(false)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).toHaveBeenCalledWith({
      action: "push permission status changed",
      from: "authorized",
      to: "denied",
    })
    expect(lastStatus()).toBe(false)
  })

  it("does not emit when the status is unchanged", async () => {
    __globalStoreTestUtils__?.injectState({
      artsyPrefs: { pushPromptLogic: { lastPushNotificationPermissionStatus: true } },
    })
    mockEnabled.mockResolvedValue(true)

    await reportPushPermissionStatus()

    expect(mockPostEventToProviders).not.toHaveBeenCalled()
  })
})
