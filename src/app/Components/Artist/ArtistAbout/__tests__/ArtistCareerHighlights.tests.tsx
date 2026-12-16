import { fireEvent, screen } from "@testing-library/react-native"
import { ArtistCareerHighlightsTestsQuery } from "__generated__/ArtistCareerHighlightsTestsQuery.graphql"
import { ArtistCareerHighlights } from "app/Components/Artist/ArtistAbout/ArtistCareerHighlights"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

let mockEnableArtistStory = false

jest.mock("app/utils/hooks/useEnableArtistStory", () => ({
  useEnableArtistStory: () => ({
    enableArtistStory: mockEnableArtistStory,
    trackExperiment: jest.fn(),
  }),
}))

describe("ArtistCareerHighlights", () => {
  beforeEach(() => {
    mockEnableArtistStory = false
  })

  const { renderWithRelay } = setupTestWrapper<ArtistCareerHighlightsTestsQuery>({
    Component: (props) => <ArtistCareerHighlights artist={props.artist!} />,
    query: graphql`
      query ArtistCareerHighlightsTestsQuery @relay_test_operation {
        artist(id: "artist-id") {
          ...ArtistCareerHighlights_artist @arguments(includeShows: true)
        }
      }
    `,
  })

  it("renders", async () => {
    await renderWithRelay({ Artist: () => ({ insights: insights }) })

    expect(screen.getByText("Highlight 1")).toBeOnTheScreen()
    expect(screen.getByText("Highlight 2")).toBeOnTheScreen()
  })

  it("toggle works", async () => {
    await renderWithRelay({ Artist: () => ({ insights: insights }) })

    expect(screen.queryByText("AB, CD, and EF")).not.toBeOnTheScreen()
    expect(screen.queryByText("GH, IJ, and KL")).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Highlight 1"))
    expect(screen.getByText("AB, CD, and EF")).toBeOnTheScreen()
    expect(screen.queryByText("GH, IJ, and KL")).not.toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Highlight 2"))
    expect(screen.getByText("AB, CD, and EF")).toBeOnTheScreen()
    expect(screen.getByText("GH, IJ, and KL")).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Highlight 1"))
    expect(screen.queryByText("AB, CD, and EF")).not.toBeOnTheScreen()
    expect(screen.getByText("GH, IJ, and KL")).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Highlight 2"))
    expect(screen.queryByText("AB, CD, and EF")).not.toBeOnTheScreen()
    expect(screen.queryByText("GH, IJ, and KL")).not.toBeOnTheScreen()
  })

  describe("with the artist story off", () => {
    beforeEach(() => {
      mockEnableArtistStory = false
    })

    it("shows half of the insights if the insights length is greater than 4", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights: ["1", "2", "3", "4", "5"].map((e) => ({ label: `element ${e}` })),
        }),
      })

      expect(screen.queryByText("element 1")).not.toBeOnTheScreen()
      expect(screen.queryByText("element 2")).not.toBeOnTheScreen()
      expect(screen.getByText("element 3")).toBeOnTheScreen()
      expect(screen.getByText("element 4")).toBeOnTheScreen()
      expect(screen.getByText("element 5")).toBeOnTheScreen()
    })

    it("leaves out the show rows", async () => {
      await renderWithRelay({ Artist: () => ({ insights, ...recentShows }) })

      expect(screen.getByText("Highlight 1")).toBeOnTheScreen()
      expect(screen.queryByText("Recent solo shows")).not.toBeOnTheScreen()
      expect(screen.queryByText("Recent art fair presentations")).not.toBeOnTheScreen()
    })
  })

  describe("with the artist story on", () => {
    beforeEach(() => {
      mockEnableArtistStory = true
    })

    it("shows all of the insights if the insights length is greater than 4", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights: ["1", "2", "3", "4", "5"].map((e) => ({ label: `element ${e}` })),
        }),
      })

      expect(screen.getByText("element 1")).toBeOnTheScreen()
      expect(screen.getByText("element 2")).toBeOnTheScreen()
      expect(screen.getByText("element 3")).toBeOnTheScreen()
      expect(screen.getByText("element 4")).toBeOnTheScreen()
      expect(screen.getByText("element 5")).toBeOnTheScreen()
    })

    it("adds the recent solo shows and fair presentations after the insights", async () => {
      await renderWithRelay({ Artist: () => ({ insights, ...recentShows }) })

      expect(screen.getByText("Highlight 1")).toBeOnTheScreen()
      expect(screen.getByText("Recent solo shows")).toBeOnTheScreen()
      expect(screen.getByText("Recent art fair presentations")).toBeOnTheScreen()
    })

    it("leaves out a show row when the artist has no such shows", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights,
          soloShows: { ...recentShows.soloShows, totalCount: 0 },
          fairBooths: { ...recentShows.fairBooths, totalCount: 0 },
        }),
      })

      expect(screen.getByText("Highlight 1")).toBeOnTheScreen()
      expect(screen.queryByText("Recent solo shows")).not.toBeOnTheScreen()
      expect(screen.queryByText("Recent art fair presentations")).not.toBeOnTheScreen()
    })

    it("renders nothing without insights or shows", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights: [],
          soloShows: { totalCount: 0, edges: [] },
          fairBooths: { totalCount: 0, edges: [] },
        }),
      })

      expect(screen.queryByText("Highlights and Achievements")).not.toBeOnTheScreen()
    })
  })

  describe("tracking", () => {
    it("tracks toggling an insight by its kind", async () => {
      await renderWithRelay({
        Artist: () => ({ insights: [{ kind: "SOLO_SHOW", label: "Solo show", entities: [] }] }),
      })

      await fireEvent.press(screen.getByText("Solo show"))

      expect(mockTrackEvent).toHaveBeenCalledTimes(1)
      expect(mockTrackEvent.mock.calls[0]).toMatchInlineSnapshot(`
[
  {
    "action": "toggledAccordion",
    "context_module": "artistAchievements",
    "context_owner_type": "artistAbout",
    "expand": true,
    "subject": "SOLO_SHOW",
  },
]
`)
    })

    it("tracks closing an insight", async () => {
      await renderWithRelay({
        Artist: () => ({ insights: [{ kind: "SOLO_SHOW", label: "Solo show", entities: [] }] }),
      })

      await fireEvent.press(screen.getByText("Solo show"))
      await fireEvent.press(screen.getByText("Solo show"))

      expect(mockTrackEvent).toHaveBeenCalledTimes(2)
      expect(mockTrackEvent.mock.calls[1][0]).toMatchObject({ expand: false })
    })

    it("tracks an insight without a kind by its label", async () => {
      await renderWithRelay({
        Artist: () => ({ insights: [{ kind: null, label: "Solo show", entities: [] }] }),
      })

      await fireEvent.press(screen.getByText("Solo show"))

      expect(mockTrackEvent).toHaveBeenCalledTimes(1)
      expect(mockTrackEvent.mock.calls[0][0]).toMatchObject({ subject: "Solo show" })
    })
  })

  describe("formatList function", () => {
    it("returns empty string for empty array", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights: [{ entities: [], label: "Test", description: "fallback" }],
        }),
      })

      await fireEvent.press(screen.getByText("Test"))
      expect(screen.getByText("fallback")).toBeOnTheScreen()
    })

    it("returns single item for array with one element", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights: [{ entities: ["Single Item"], label: "Test", description: "fallback" }],
        }),
      })

      await fireEvent.press(screen.getByText("Test"))
      expect(screen.getByText("Single Item")).toBeOnTheScreen()
    })

    it("formats two items with 'and'", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights: [{ entities: ["First", "Second"], label: "Test", description: "fallback" }],
        }),
      })

      await fireEvent.press(screen.getByText("Test"))
      expect(screen.getByText("First and Second")).toBeOnTheScreen()
    })

    it("formats multiple items with commas and 'and'", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights: [
            { entities: ["First", "Second", "Third"], label: "Test", description: "fallback" },
          ],
        }),
      })

      await fireEvent.press(screen.getByText("Test"))
      expect(screen.getByText("First, Second, and Third")).toBeOnTheScreen()
    })

    it("handles items with commas correctly", async () => {
      await renderWithRelay({
        Artist: () => ({
          insights: [
            {
              entities: [
                "Museum of Modern Art, New York",
                "Whitney Museum, New York",
                "Tate Modern, London",
              ],
              label: "Test",
              description: "fallback",
            },
          ],
        }),
      })

      await fireEvent.press(screen.getByText("Test"))
      expect(
        screen.getByText(
          "Museum of Modern Art, New York, Whitney Museum, New York, and Tate Modern, London"
        )
      ).toBeOnTheScreen()
    })
  })
})

const insights = [
  { entities: ["AB", "CD", "EF"], label: "Highlight 1" },
  { entities: ["GH", "IJ", "KL"], label: "Highlight 2" },
]

const recentShows = {
  soloShows: {
    totalCount: 1,
    edges: [{ node: { name: "Show One", startYear: "2024", partner: null } }],
  },
  fairBooths: {
    totalCount: 1,
    edges: [{ node: { name: "Booth One", fair: { name: "Fair One" } } }],
  },
}
