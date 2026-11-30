import { OwnerType } from "@artsy/cohesion"
import { fireEvent, screen, waitFor } from "@testing-library/react-native"
import { FilterData, FilterParamName } from "app/Components/ArtworkFilter/ArtworkFilterHelpers"
import {
  ArtworkFiltersState,
  ArtworkFiltersStoreProvider,
  getArtworkFiltersModel,
} from "app/Components/ArtworkFilter/ArtworkFilterStore"
import { SavedSearchEntity } from "app/Components/ArtworkFilter/SavedSearch/types"
import { CreateSavedSearchAlert } from "app/Scenes/SavedSearchAlert/CreateSavedSearchAlert"
import { CreateSavedSearchAlertParams } from "app/Scenes/SavedSearchAlert/SavedSearchAlertModel"
import { PushAuthorizationStatus } from "app/system/notifications/getNotificationsPermissions"
import { getMockRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { flushPromiseQueue } from "app/utils/tests/flushPromiseQueue"
import { mockFetchNotificationPermissions } from "app/utils/tests/mockFetchNotificationPermissions"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { resolveMostRecentRelayOperation } from "app/utils/tests/resolveMostRecentRelayOperation"
import { createMockEnvironment } from "relay-test-utils"
import { MockResolvers } from "relay-test-utils/lib/RelayMockPayloadGenerator"

const filters: FilterData[] = [
  {
    displayText: "Bid",
    paramName: FilterParamName.waysToBuyBid,
    paramValue: true,
  },
  {
    displayText: "Open Edition",
    paramName: FilterParamName.attributionClass,
    paramValue: ["open edition"],
  },
]

const initialData: ArtworkFiltersState = {
  selectedFilters: [],
  appliedFilters: filters,
  previouslyAppliedFilters: filters,
  applyFilters: false,
  aggregations: [],
  filterType: "artwork",
  counts: {
    total: null,
    followedArtists: null,
  },
  showFilterArtworksModal: false,
  sizeMetric: "cm",
}

const savedSearchEntity: SavedSearchEntity = {
  artists: [],
  owner: {
    type: OwnerType.artist,
    id: "ownerId",
    slug: "ownerSlug",
  },
}

const defaultParams: CreateSavedSearchAlertParams = {
  attributes: {
    attributionClass: ["open edition"],
    atAuction: true,
  },
  entity: savedSearchEntity,
  onComplete: jest.fn(),
  onClosePress: jest.fn(),
}

// Use the real useNavigation so the alert flow's own stack navigates between screens
jest.mock("@react-navigation/native", () => ({
  ...jest.requireActual("@react-navigation/native"),
  useFocusEffect: require("react").useEffect,
  useIsFocused: () => true,
}))

jest.mock("app/Scenes/SavedSearchAlert/useSavedSearchPills", () => {
  return {
    useSavedSearchPills: () => [
      { label: "Open Edition", paramName: "attributionClass", value: "open-edition" },
      { label: "Bid", paramName: "atAuction", value: "bid" },
    ],
  }
})

describe("CreateSavedSearchAlert", () => {
  let mockEnvironment: ReturnType<typeof createMockEnvironment>
  const notificationPermissions = mockFetchNotificationPermissions()

  beforeEach(() => {
    mockEnvironment = getMockRelayEnvironment()
    notificationPermissions.mockClear()
  })

  const waitForPendingOperation = () =>
    waitFor(() => expect(mockEnvironment.mock.getAllOperations()).not.toHaveLength(0))

  const TestRenderer = (params: Partial<CreateSavedSearchAlertParams>) => {
    return (
      <ArtworkFiltersStoreProvider
        runtimeModel={{
          ...getArtworkFiltersModel(),
          ...initialData,
        }}
      >
        <CreateSavedSearchAlert visible params={{ ...defaultParams, ...params }} />
      </ArtworkFiltersStoreProvider>
    )
  }

  const setStatusForPushNotifications = (status: PushAuthorizationStatus) => {
    notificationPermissions.mockImplementation(() => Promise.resolve(status))
  }

  const mockOperationByName = async (operationName: string, mockResolvers: MockResolvers) => {
    await waitFor(() => {
      const operation = mockEnvironment.mock.getMostRecentOperation()

      if (operation.fragment.node.name !== operationName) {
        throw new Error("Failed")
      }
    })

    await resolveMostRecentRelayOperation(mockEnvironment, mockResolvers)
  }

  it("renders without throwing an error", async () => {
    await renderWithWrappers(<TestRenderer />)

    await waitForPendingOperation()
    await resolveMostRecentRelayOperation(mockEnvironment)

    expect(screen.getByText("Bid")).toBeTruthy()
    expect(screen.getByText("Open Edition")).toBeTruthy()
  })

  it("should call onClosePress handler when the close button is pressed", async () => {
    const onClosePressMock = jest.fn()
    await renderWithWrappers(<TestRenderer onClosePress={onClosePressMock} />)

    await fireEvent.press(screen.getByTestId("fancy-modal-header-left-button"))

    expect(onClosePressMock).toBeCalled()
  })

  describe("Android back button", () => {
    it("closes the modal from the first screen", async () => {
      const onClosePressMock = jest.fn()
      await renderWithWrappers(<TestRenderer onClosePress={onClosePressMock} />)

      await fireEvent(screen.getByTestId("create-alert-modal"), "requestClose")

      expect(onClosePressMock).toHaveBeenCalledTimes(1)
    })

    it("goes back to the previous screen from a nested screen", async () => {
      const onClosePressMock = jest.fn()
      await renderWithWrappers(<TestRenderer onClosePress={onClosePressMock} />)

      await waitForPendingOperation()
      await resolveMostRecentRelayOperation(mockEnvironment)

      await fireEvent.press(await screen.findByText("Add Filters"))
      expect(await screen.findByText("Filters")).toBeOnTheScreen()

      await fireEvent(screen.getByTestId("create-alert-modal"), "requestClose")

      await waitFor(() => expect(screen.queryByText("Filters")).not.toBeOnTheScreen())
      expect(onClosePressMock).not.toHaveBeenCalled()
    })

    it("closes the modal from the confirmation screen", async () => {
      const onClosePressMock = jest.fn()
      setStatusForPushNotifications(PushAuthorizationStatus.Authorized)
      await renderWithWrappers(<TestRenderer onClosePress={onClosePressMock} />)

      await waitForPendingOperation()
      await resolveMostRecentRelayOperation(mockEnvironment)
      await waitForPendingOperation()
      await resolveMostRecentRelayOperation(mockEnvironment)

      await fireEvent.changeText(screen.getByTestId("alert-input-details"), "something new")
      await fireEvent.press(screen.getByTestId("save-alert-button"))

      await mockOperationByName("getAlertByCriteriaQuery", {
        Alert: () => ({ internalID: null }),
      })
      await mockOperationByName("createSavedSearchAlertMutation", {
        Alert: () => ({ internalID: "internalID", searchCriteriaID: "searchCriteriaID" }),
      })

      expect(await screen.findByText("Your alert has been saved")).toBeOnTheScreen()

      await fireEvent(screen.getByTestId("create-alert-modal"), "requestClose")

      expect(onClosePressMock).toHaveBeenCalledTimes(1)
      expect(screen.getByText("Your alert has been saved")).toBeOnTheScreen()
    })
  })

  it("calls onComplete when alert was saved", async () => {
    const onCompleteMock = jest.fn()

    setStatusForPushNotifications(PushAuthorizationStatus.Authorized)
    await renderWithWrappers(<TestRenderer onComplete={onCompleteMock} />)

    await waitForPendingOperation()
    await resolveMostRecentRelayOperation(mockEnvironment)
    await waitForPendingOperation()
    await resolveMostRecentRelayOperation(mockEnvironment)

    await fireEvent.changeText(screen.getByTestId("alert-input-details"), "something new")
    await fireEvent.press(screen.getByTestId("save-alert-button"))

    // Check alert duplicate
    await mockOperationByName("getAlertByCriteriaQuery", {
      Alert: () => ({
        internalID: null,
      }),
    })

    // Update alert
    await mockOperationByName("createSavedSearchAlertMutation", {
      Alert: () => ({
        internalID: "internalID",
        searchCriteriaID: "searchCriteriaID",
      }),
    })

    await waitFor(() =>
      expect(onCompleteMock).toHaveBeenCalledWith({
        id: "internalID",
        searchCriteriaID: "searchCriteriaID",
      })
    )
  })

  describe("Notification toggles", () => {
    it("email toggle is enabled by default if the user has allowed email notifications", async () => {
      setStatusForPushNotifications(PushAuthorizationStatus.Authorized)
      await renderWithWrappers(<TestRenderer />)

      await waitForPendingOperation()
      await resolveMostRecentRelayOperation(mockEnvironment)

      await waitForPendingOperation()
      await resolveMostRecentRelayOperation(mockEnvironment, {
        Viewer: () => ({
          notificationPreferences: [
            { status: "SUBSCRIBED", name: "custom_alerts", channel: "email" },
          ],
        }),
      })

      await flushPromiseQueue()

      expect(screen.queryByLabelText("Email Toggler")).toHaveProp("accessibilityState", {
        selected: true,
      })
    })

    it("email toggle is disabled by default if the user has not allowed email notifications", async () => {
      setStatusForPushNotifications(PushAuthorizationStatus.Authorized)
      await renderWithWrappers(<TestRenderer />)

      await waitForPendingOperation()
      await resolveMostRecentRelayOperation(mockEnvironment, {
        Viewer: () => ({
          notificationPreferences: [
            { status: "UNSUBSCRIBED", name: "custom_alerts", channel: "email" },
          ],
        }),
      })

      await flushPromiseQueue()

      expect(screen.queryByLabelText("Email Toggler")).toHaveProp("accessibilityState", {
        selected: false,
      })
    })

    it("push toggle is enabled by default when push permissions are enabled", async () => {
      setStatusForPushNotifications(PushAuthorizationStatus.Authorized)
      await renderWithWrappers(<TestRenderer />)

      await waitForPendingOperation()
      await resolveMostRecentRelayOperation(mockEnvironment)

      expect(screen.queryByLabelText("Push Notifications Toggler")).toHaveProp(
        "accessibilityState",
        {
          selected: true,
        }
      )
    })

    it("push toggle is disabled by default when push permissions are denied", async () => {
      setStatusForPushNotifications(PushAuthorizationStatus.Denied)
      await renderWithWrappers(<TestRenderer />)

      await resolveMostRecentRelayOperation(mockEnvironment, {
        Viewer: () => ({
          notificationPreferences: [{ status: "SUBSCRIBED" }],
        }),
      })

      await flushPromiseQueue()

      expect(screen.queryByLabelText("Push Notifications Toggler")).toHaveProp(
        "accessibilityState",
        {
          selected: false,
        }
      )
    })

    it("push toggle is disabled by default when push permissions are not determined", async () => {
      setStatusForPushNotifications(PushAuthorizationStatus.NotDetermined)
      await renderWithWrappers(<TestRenderer />)

      await resolveMostRecentRelayOperation(mockEnvironment, {
        Viewer: () => ({
          notificationPreferences: [{ status: "SUBSCRIBED" }],
        }),
      })
      await flushPromiseQueue()

      expect(screen.queryByLabelText("Push Notifications Toggler")).toHaveProp(
        "accessibilityState",
        {
          selected: false,
        }
      )
    })
  })
})
