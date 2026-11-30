import { OwnerType } from "@artsy/cohesion"
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native"
import {
  SavedSearchEntity,
  SearchCriteriaAttributes,
} from "app/Components/ArtworkFilter/SavedSearch/types"
import {
  CreateSavedSearchModal,
  CreateSavedSearchModalProps,
  tracks,
} from "app/Scenes/SavedSearchAlert/CreateSavedSearchModal"
import {
  CreateSavedSearchAlertNavigationStack,
  CreateSavedSearchAlertParams,
  SavedSearchAlertMutationResult,
} from "app/Scenes/SavedSearchAlert/SavedSearchAlertModel"
import {
  SavedSearchStoreProvider,
  savedSearchModel,
} from "app/Scenes/SavedSearchAlert/SavedSearchStore"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { useState } from "react"
import { Platform } from "react-native"

// Wrap the real component to record the params it receives
let mockCreateSavedSearchAlertParams: CreateSavedSearchAlertParams | undefined
let mockCreateSavedSearchAlertOnDismiss: (() => void) | undefined
let mockIsCreateSavedSearchAlertMounted = false
jest.mock("app/Scenes/SavedSearchAlert/CreateSavedSearchAlert", () => {
  const actual = jest.requireActual("app/Scenes/SavedSearchAlert/CreateSavedSearchAlert")
  const { useEffect } = jest.requireActual("react")
  return {
    ...actual,
    CreateSavedSearchAlert: (props: any) => {
      mockCreateSavedSearchAlertParams = props.params
      mockCreateSavedSearchAlertOnDismiss = props.onDismiss
      useEffect(() => {
        mockIsCreateSavedSearchAlertMounted = true
        return () => {
          mockIsCreateSavedSearchAlertMounted = false
        }
      }, [])
      return <actual.CreateSavedSearchAlert {...props} />
    },
  }
})

jest.mock("app/Scenes/SavedSearchAlert/queries/getAlertByCriteria", () => ({
  getAlertByCriteria: () => Promise.resolve(null),
}))

jest.mock("app/Scenes/SavedSearchAlert/mutations/createSavedSearchAlert", () => ({
  createSavedSearchAlert: () =>
    Promise.resolve({
      createAlert: {
        responseOrError: {
          alert: { internalID: "new-alert-4242", searchCriteriaID: "criteria-id" },
        },
      },
    }),
}))

jest.mock("app/Scenes/SavedSearchAlert/useSavedSearchPills", () => {
  return {
    useSavedSearchPills: () => [],
  }
})

const mockNavigate = jest.fn()
jest.mock("@react-navigation/native", () => {
  const actualNav = jest.requireActual("@react-navigation/native")
  return {
    ...actualNav,
    useNavigation: () => {
      return {
        navigate: mockNavigate,
        addListener: jest.fn(),
      }
    },
    useRoute: () => {
      const params: CreateSavedSearchAlertNavigationStack["ConfirmationScreen"] = {
        searchCriteriaID: "foo-bar-42",
        closeModal: jest.fn(),
      }

      return { params }
    },
  }
})

const savedSearchEntity: SavedSearchEntity = {
  artists: [{ id: "artistId", name: "artistName" }],
  owner: {
    type: OwnerType.artist,
    id: "ownerId",
    slug: "ownerSlug",
  },
}

const attributes: SearchCriteriaAttributes = {
  artistIDs: ["artistId"],
}

const defaultProps: CreateSavedSearchModalProps = {
  visible: true,
  entity: savedSearchEntity,
  attributes,
  closeModal: jest.fn,
}

const mockedMutationResult: SavedSearchAlertMutationResult = {
  id: "savedSearchAlertId",
  searchCriteriaID: "searchCriteriaID",
}

const TestWrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
  <SavedSearchStoreProvider
    runtimeModel={{
      ...savedSearchModel,
      attributes,
      entity: savedSearchEntity,
    }}
  >
    {children}
  </SavedSearchStoreProvider>
)

describe("CreateSavedSearchModal", () => {
  const TestRenderer = (props?: Partial<CreateSavedSearchModalProps>) => {
    return <CreateSavedSearchModal {...defaultProps} {...props} />
  }

  it("renders without throwing an error", async () => {
    await renderWithWrappers(<TestRenderer />)
  })

  it("tracks clicks when the create alert button is pressed", async () => {
    mockCreateSavedSearchAlertParams = undefined
    await renderWithWrappers(<TestRenderer />)

    await waitFor(() => expect(mockCreateSavedSearchAlertParams).toBeDefined())
    await act(() => mockCreateSavedSearchAlertParams!.onComplete?.(mockedMutationResult))

    expect(mockTrackEvent).toHaveBeenCalledWith(
      tracks.toggleSavedSearch(true, OwnerType.artist, "ownerId", "ownerSlug", "searchCriteriaID")
    )
  })

  it("navigates to the confirmation screen", async () => {
    const { renderWithRelay } = setupTestWrapper({
      Component: () => (
        <TestWrapper>
          <CreateSavedSearchModal {...defaultProps} />
        </TestWrapper>
      ),
    })

    const { env, mockResolveLastOperation } = await renderWithRelay()

    await waitFor(() => expect(env.mock.getAllOperations()).not.toHaveLength(0))
    await mockResolveLastOperation({})

    expect(screen.getByTestId("save-alert-button")).toBeOnTheScreen()

    await fireEvent.press(screen.getByTestId("save-alert-button"))

    await waitFor(() =>
      expect(mockNavigate).toHaveBeenCalledWith("ConfirmationScreen", {
        alertID: "new-alert-4242",
        searchCriteriaID: "criteria-id",
      })
    )
  })

  describe("closing the alert", () => {
    const originalPlatform = Platform.OS

    afterEach(() => {
      Platform.OS = originalPlatform
    })

    // Owns `visible` like the real parents do, so closing the alert hides it in the same instance
    const StatefulTestRenderer: React.FC<{ closeModal: () => void; onComplete: () => void }> = ({
      closeModal,
      onComplete,
    }) => {
      const [visible, setVisible] = useState(true)

      return (
        <CreateSavedSearchModal
          {...defaultProps}
          visible={visible}
          closeModal={() => {
            closeModal()
            setVisible(false)
          }}
          onComplete={onComplete}
        />
      )
    }

    const renderAndClose = async () => {
      const closeModal = jest.fn()
      const onComplete = jest.fn()
      mockCreateSavedSearchAlertParams = undefined
      mockCreateSavedSearchAlertOnDismiss = undefined

      await renderWithWrappers(
        <StatefulTestRenderer closeModal={closeModal} onComplete={onComplete} />
      )
      await waitFor(() => expect(mockCreateSavedSearchAlertParams).toBeDefined())

      // Clear the captured callback so it can only come from the render with `visible={false}`
      mockCreateSavedSearchAlertOnDismiss = undefined
      await act(() => mockCreateSavedSearchAlertParams!.onClosePress?.())

      return { closeModal, onComplete }
    }

    it("on iOS, closes the presenting modal only once the alert modal has dismissed", async () => {
      Platform.OS = "ios"
      const { closeModal, onComplete } = await renderAndClose()

      expect(closeModal).toHaveBeenCalledTimes(1)
      expect(onComplete).not.toHaveBeenCalled()
      // Hidden, but still mounted until iOS reports the dismissal
      expect(mockIsCreateSavedSearchAlertMounted).toBe(true)
      expect(mockCreateSavedSearchAlertOnDismiss).toBeDefined()

      await act(() => mockCreateSavedSearchAlertOnDismiss!())

      expect(onComplete).toHaveBeenCalledTimes(1)
      // Unmounted once dismissed, so the next open starts from a fresh navigation stack
      expect(mockIsCreateSavedSearchAlertMounted).toBe(false)
    })

    it("on Android, closes both modals straight away", async () => {
      Platform.OS = "android"
      const { closeModal, onComplete } = await renderAndClose()

      expect(onComplete).toHaveBeenCalledTimes(1)
      expect(closeModal).toHaveBeenCalledTimes(1)
    })
  })
})
