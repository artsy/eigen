import { fireEvent, screen, waitFor } from "@testing-library/react-native"
import { ArtworkListsStore } from "app/Components/ArtworkLists/ArtworkListsStore"
import { ARTWORK_LISTS_STORE_INITIAL_STATE, ArtworkEntity } from "app/Components/ArtworkLists/types"
import { CreateNewArtworkListView } from "app/Components/ArtworkLists/views/CreateNewArtworkListView/CreateNewArtworkListView"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { noop } from "lodash"
import { Platform } from "react-native"
import { KeyboardController } from "react-native-keyboard-controller"
import { graphql } from "react-relay"

describe("CreateNewArtworkListView", () => {
  const inputPlaceholder = "Name your list"
  const helloWorldText = "Hello World"

  const ContextValue = {
    state: {
      ...ARTWORK_LISTS_STORE_INITIAL_STATE,
      artwork: artworkEntity,
    },
    addingArtworkListIDs: [],
    removingArtworkListIDs: [],
    keepArtworkListPrivateIDs: [],
    shareArtworkListIDs: [],
    dispatch: noop,
    reset: noop,
    onSave: noop,
  }

  const { renderWithRelay } = setupTestWrapper({
    Component: () => {
      return (
        <ArtworkListsStore.Provider runtimeModel={ContextValue}>
          <CreateNewArtworkListView />
        </ArtworkListsStore.Provider>
      )
    },
    // added the query to make the component wrapped with a Relay environment
    query: graphql`
      query CreateNewArtworkListViewTestsQuery {
        me {
          internalID
        }
      }
    `,
  })

  describe("Error state", () => {
    it("when artwork list name is empty", async () => {
      await renderWithRelay()

      const input = screen.getByPlaceholderText(inputPlaceholder)
      await fireEvent.changeText(input, helloWorldText)
      await fireEvent.changeText(input, "")

      expect(await screen.findByText("Name is required"))
    })

    it("submit (blur) when artwork list name is empty", async () => {
      await renderWithRelay()

      const input = screen.getByPlaceholderText(inputPlaceholder)
      await fireEvent.changeText(input, "")

      await fireEvent(input, "submitEditing")

      expect(await screen.findByText("Name is required"))
    })

    it("does not show when sharing is switched off before the name is edited", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({
        AREnableArtworkListOfferability: true,
      })

      await renderWithRelay()

      await fireEvent(screen.getByRole("switch"), "valueChange", false)

      await waitFor(() => expect(screen.getByRole("switch")).not.toBeChecked())
      expect(screen.queryByText("Name is required")).not.toBeOnTheScreen()

      await fireEvent(screen.getByPlaceholderText(inputPlaceholder), "submitEditing")

      expect(await screen.findByText("Name is required")).toBeOnTheScreen()
    })

    it("when mutation returned error", async () => {
      console.error = jest.fn() // Silences component logging.

      const errorMessage = "You already have a list with this name."

      const { env, mockResolveLastOperation } = await renderWithRelay()
      jest.spyOn(KeyboardController, "isVisible").mockReturnValue(true)

      const input = screen.getByPlaceholderText(inputPlaceholder)
      await fireEvent.changeText(input, helloWorldText)

      await fireEvent(input, "submitEditing")

      await waitFor(() =>
        expect(env.mock.getMostRecentOperation().request.node.operation.name).toBe(
          "useCreateNewArtworkListMutation"
        )
      )
      await mockResolveLastOperation({
        Mutation: () => ({
          createCollection: {
            responseOrError: {
              __typename: "CreateCollectionFailure",
              mutationError: {
                fieldErrors: [
                  {
                    name: "name",
                    message: errorMessage,
                  },
                ],
              },
            },
          },
        }),
      })

      expect(screen.getByText(errorMessage)).toBeOnTheScreen()
    })
  })

  describe("Save button, Android only", () => {
    beforeEach(() => {
      Platform.OS = "android"
    })

    it("disabled by default", async () => {
      await renderWithRelay()

      expect(screen.getByText("Save")).toBeDisabled()
    })

    it("disabled when artwork list name is empty", async () => {
      await renderWithRelay()

      await fireEvent.changeText(screen.getByPlaceholderText(inputPlaceholder), helloWorldText)
      await fireEvent.changeText(screen.getByPlaceholderText(inputPlaceholder), "")

      expect(screen.getByText("Save")).toBeDisabled()
    })

    it("enabled when artwork list name is entered", async () => {
      await renderWithRelay()

      await fireEvent.changeText(screen.getByPlaceholderText(inputPlaceholder), helloWorldText)

      expect(screen.getByText("Save")).toBeEnabled()
    })
  })

  describe("Sucess state Android", () => {
    beforeEach(() => {
      Platform.OS = "android"
    })

    it("when mutation returned success", async () => {
      const { env, mockResolveLastOperation } = await renderWithRelay()
      jest.spyOn(KeyboardController, "isVisible").mockReturnValue(false)

      const input = screen.getByPlaceholderText(inputPlaceholder)
      await fireEvent.changeText(input, helloWorldText)

      await fireEvent.press(screen.getByText("Save"))

      await waitFor(() =>
        expect(env.mock.getMostRecentOperation().request.node.operation.name).toBe(
          "useCreateNewArtworkListMutation"
        )
      )
      await mockResolveLastOperation({
        Mutation: () => ({
          createCollection: {
            responseOrError: {
              __typename: "CreateCollectionSuccess",
              collection: {
                internalID: "artwork-list-id",
                name: helloWorldText,
                shareableWithPartners: true,
                artworksCount: 0,
              },
            },
          },
        }),
      })

      expect(screen.queryByText("Name is required")).not.toBeOnTheScreen()
    })
  })

  describe("Sucess state iOS", () => {
    beforeEach(() => {
      Platform.OS = "ios"
    })

    it("when mutation returned success", async () => {
      const { env, mockResolveLastOperation } = await renderWithRelay()
      jest.spyOn(KeyboardController, "isVisible").mockReturnValue(false)

      const input = screen.getByPlaceholderText(inputPlaceholder)
      await fireEvent.changeText(input, helloWorldText)

      await fireEvent(input, "submitEditing")

      await waitFor(() =>
        expect(env.mock.getMostRecentOperation().request.node.operation.name).toBe(
          "useCreateNewArtworkListMutation"
        )
      )
      await mockResolveLastOperation({
        Mutation: () => ({
          createCollection: {
            responseOrError: {
              __typename: "CreateCollectionSuccess",
              collection: {
                internalID: "artwork-list-id",
                name: helloWorldText,
                shareableWithPartners: true,
                artworksCount: 0,
              },
            },
          },
        }),
      })

      expect(screen.queryByText("Name is required")).not.toBeOnTheScreen()
    })
  })

  describe("Textual content", () => {
    it("default state", async () => {
      await renderWithRelay()

      expect(screen.getByText("New list")).toBeOnTheScreen()
    })

    it("default state with AREnableArtworkListOfferability ff on", async () => {
      __globalStoreTestUtils__?.injectFeatureFlags({
        AREnableArtworkListOfferability: true,
      })

      await renderWithRelay()

      expect(screen.getByText("New list")).toBeOnTheScreen()
      expect(screen.getByText("Share list with galleries")).toBeOnTheScreen()

      // test that the explanatory text is not visible by default
      expect(screen.queryByText("Shared lists are eligible to receive")).not.toBeOnTheScreen()
      await fireEvent.press(screen.getByText("Share list with galleries", { exact: false }))
      expect(
        screen.getByText("Shared lists are eligible to receive", { exact: false })
      ).toBeOnTheScreen()
    })
  })

  describe("Remaining characters", () => {
    it("default state", async () => {
      await renderWithRelay()

      expect(screen.getByText("0 / 40")).toBeOnTheScreen()
    })

    it("when user entered 39 characters", async () => {
      await renderWithRelay()

      const longText = "a".repeat(39)
      await fireEvent.changeText(screen.getByPlaceholderText(inputPlaceholder), longText)

      expect(screen.getByText("39 / 40")).toBeOnTheScreen()
    })

    it("when user entered something", async () => {
      await renderWithRelay()

      await fireEvent.changeText(screen.getByPlaceholderText(inputPlaceholder), "abc")

      expect(screen.getByText("3 / 40")).toBeOnTheScreen()
    })

    it("when user has reached the allowed limit", async () => {
      await renderWithRelay()

      const input = screen.getByPlaceholderText(inputPlaceholder)
      // The native TextInput stops typing at maxLength; fireEvent.changeText would bypass it
      expect(input).toHaveProp("maxLength", 40)

      await fireEvent.changeText(input, "a".repeat(40))

      expect(screen.getByText("40 / 40")).toBeOnTheScreen()
    })
  })
})

const artworkEntity: ArtworkEntity = {
  artistNames: "Banksy",
  id: "artwork-id",
  imageURL: null,
  internalID: "artwork-internal-id",
  isInAuction: false,
  title: "Artwork Title",
  year: "2023",
}
