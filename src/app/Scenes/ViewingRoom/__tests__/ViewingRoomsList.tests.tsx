import "@shopify/flash-list/jestSetup"
import { act, screen, waitFor } from "@testing-library/react-native"
import { ViewingRoomsListScreen } from "app/Scenes/ViewingRoom/ViewingRoomsList"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { resolveMostRecentRelayOperation } from "app/utils/tests/resolveMostRecentRelayOperation"
import { Dimensions } from "react-native"
import { RelayEnvironmentProvider } from "react-relay"
import { createMockEnvironment } from "relay-test-utils"

// Everywhere else it is mocked with a FlatList, which can't change its number of columns
jest.mock("@shopify/flash-list", () => jest.requireActual("@shopify/flash-list"))

const initialWindow = Dimensions.get("window")

const resizeWindow = (width: number, height: number) => {
  Dimensions.set({ window: { ...initialWindow, width, height } })
}

describe("ViewingRoomsList", () => {
  let mockEnvironment: ReturnType<typeof createMockEnvironment>
  beforeEach(() => {
    mockEnvironment = createMockEnvironment()
  })

  afterEach(async () => {
    await act(() => resizeWindow(initialWindow.width, initialWindow.height))
  })

  const renderViewingRooms = async () => {
    await renderWithWrappers(
      <RelayEnvironmentProvider environment={mockEnvironment}>
        <ViewingRoomsListScreen />
      </RelayEnvironmentProvider>
    )

    expect(screen.getByTestId("viewing-rooms-list-placeholder")).toBeOnTheScreen()

    await resolveMostRecentRelayOperation(mockEnvironment, {
      Query: () => ({
        viewingRoomsConnection: {
          pageInfo: { hasNextPage: true, endCursor: "cursor" },
          edges: [
            { node: { internalID: "1", title: "one", status: "live" } },
            { node: { internalID: "2", title: "two", status: "live" } },
            { node: { internalID: "3", title: "three", status: "closed" } },
            { node: { internalID: "4", title: "four", status: "sheduled" } },
          ],
        },
      }),
    })
    await waitFor(() =>
      expect(screen.queryByTestId("viewing-rooms-list-placeholder")).not.toBeOnTheScreen()
    )
  }

  it("renders viewing rooms", async () => {
    await renderViewingRooms()

    // ViewingRoomsListItem renders each viewing room's title
    expect(screen.getAllByText(/^(one|two|three|four)$/).length).toBeGreaterThanOrEqual(2)
  })

  it.each([
    [1, "a phone", 402, 874],
    [1, "a closed foldable", 466, 678],
    [2, "an open foldable", 951, 669],
    [2, "a tablet", 834, 1210],
    [3, "a tablet on its side", 1210, 834],
  ])("has %i in a row on %s", async (columns, _, width, height) => {
    resizeWindow(width, height)
    await renderViewingRooms()

    expect(screen.getByTestId("viewing-rooms-list")).toHaveProp("numColumns", columns)
  })

  it("doesn't ask again without end when the next page fails to load", async () => {
    await renderViewingRooms()

    let failures = 0
    while (mockEnvironment.mock.getAllOperations().length > 0 && failures < 5) {
      await act(() => mockEnvironment.mock.rejectMostRecentOperation(new Error("offline")))
      failures++
    }

    expect(failures).toBe(1)
  })

  it("changes its columns without starting over", async () => {
    resizeWindow(466, 678)
    await renderViewingRooms()
    const list = screen.getByTestId("viewing-rooms-list")
    const header = screen.getByText("Latest")
    const room = screen.getAllByText("one").at(-1)

    await act(() => resizeWindow(951, 669))

    expect(list).toHaveProp("numColumns", 2)
    expect(list).toBeOnTheScreen()
    expect(header).toBeOnTheScreen()
    expect(room).toBeOnTheScreen()
  })
})
