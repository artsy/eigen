import "@shopify/flash-list/jestSetup"
import { act, screen } from "@testing-library/react-native"
import { ArtworkLists } from "app/Scenes/ArtworkLists/ArtworkLists"
import { renderWithHookWrappersTL } from "app/utils/tests/renderWithWrappers"
import { resolveMostRecentRelayOperation } from "app/utils/tests/resolveMostRecentRelayOperation"
import { createMockEnvironment } from "relay-test-utils"

// Everywhere else it is mocked with a FlatList, which asks for the next page at other times
jest.mock("@shopify/flash-list", () => jest.requireActual("@shopify/flash-list"))

describe("ArtworkLists", () => {
  let mockEnvironment: ReturnType<typeof createMockEnvironment>

  const TestRenderer = () => <ArtworkLists />

  beforeEach(() => {
    mockEnvironment = createMockEnvironment()
  })

  it("renders Artwork lists", async () => {
    await renderWithHookWrappersTL(<TestRenderer />, mockEnvironment)

    await act(async () => {
      await resolveMostRecentRelayOperation(mockEnvironment, {
        Me: () => ({
          savedArtworksArtworkList,
          customArtworkLists,
        }),
      })
    })

    expect(await screen.findByText("Saved Artworks")).toBeTruthy()
    expect(screen.getByText("Custom Artwork List 1")).toBeTruthy()
    expect(screen.getByText("Custom Artwork List 2")).toBeTruthy()
  })

  it("doesn't ask again without end when the next page fails to load", async () => {
    await renderWithHookWrappersTL(<TestRenderer />, mockEnvironment)

    await act(async () => {
      await resolveMostRecentRelayOperation(mockEnvironment, {
        Me: () => ({
          savedArtworksArtworkList,
          customArtworkLists: {
            ...customArtworkLists,
            pageInfo: { hasNextPage: true, endCursor: "cursor" },
          },
        }),
      })
    })

    let failures = 0
    while (mockEnvironment.mock.getAllOperations().length > 0 && failures < 5) {
      await act(async () => {
        mockEnvironment.mock.rejectMostRecentOperation(new Error("offline"))
      })
      failures++
    }

    expect(failures).toBe(1)
  })

  describe("Artwork lists item count", () => {
    it("renders 'Artworks' label for more than 1 artworks", async () => {
      await renderWithHookWrappersTL(<TestRenderer />, mockEnvironment)

      await act(async () => {
        await resolveMostRecentRelayOperation(mockEnvironment, {
          Me: () => ({
            savedArtworksArtworkList,
            customArtworkLists,
          }),
        })
      })

      // Saved Artworks
      expect(await screen.findByText("5 Artworks")).toBeTruthy()

      // Custom Artworks
      expect(screen.getByText("2 Artworks")).toBeTruthy()
    })

    it("renders 'Artwork' label for 1 artwork", async () => {
      await renderWithHookWrappersTL(<TestRenderer />, mockEnvironment)

      await act(async () => {
        await resolveMostRecentRelayOperation(mockEnvironment, {
          Me: () => ({
            savedArtworksArtworkList,
            customArtworkLists,
          }),
        })
      })

      // Custom Artworks
      expect(await screen.findByText("1 Artwork")).toBeTruthy()
    })
  })
})

const savedArtworksArtworkList = {
  internalID: "saved-artworks",
  name: "Saved Artworks",
  isSavedArtwork: true,
  artworksCount: 5,
}

const customArtworkListOne = {
  internalID: "custom-artwork-list-one",
  name: "Custom Artwork List 1",
  isSavedArtwork: false,
  artworksCount: 1,
}

const customArtworkListTwo = {
  internalID: "custom-artwork-list-two",
  name: "Custom Artwork List 2",
  isSavedArtwork: false,
  artworksCount: 2,
}

const customArtworkLists = {
  edges: [
    {
      node: customArtworkListOne,
    },
    {
      node: customArtworkListTwo,
    },
  ],
}
