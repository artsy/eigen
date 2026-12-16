import { fireEvent, screen } from "@testing-library/react-native"
import { ArtistCareerHighlightRecentShowsTestsQuery } from "__generated__/ArtistCareerHighlightRecentShowsTestsQuery.graphql"
import { ArtistCareerHighlightRecentShows } from "app/Components/Artist/ArtistAbout/ArtistCareerHighlightRecentShows"
import { mockTrackEvent } from "app/utils/tests/globallyMockedStuff"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

describe("ArtistCareerHighlightRecentShows", () => {
  const { renderWithRelay } = setupTestWrapper<ArtistCareerHighlightRecentShowsTestsQuery>({
    Component: ({ artist }) => (
      <>
        {!!artist?.soloShows && (
          <ArtistCareerHighlightRecentShows kind="soloShows" shows={artist.soloShows} />
        )}
        {!!artist?.fairBooths && (
          <ArtistCareerHighlightRecentShows kind="fairBooths" shows={artist.fairBooths} />
        )}
      </>
    ),
    query: graphql`
      query ArtistCareerHighlightRecentShowsTestsQuery @relay_test_operation {
        artist(id: "artist-id") {
          soloShows: showsConnection(first: 5, atAFair: false, soloShow: true) {
            ...ArtistCareerHighlightRecentShows_shows
          }
          fairBooths: showsConnection(first: 5, atAFair: true) {
            ...ArtistCareerHighlightRecentShows_shows
          }
        }
      }
    `,
  })

  it("lists the solo shows by venue and year", async () => {
    await renderWithRelay({ Artist: () => recentShows })

    await fireEvent.press(screen.getByText("Recent solo shows"))
    expect(
      screen.getByText("Gallery One (2024), Museum Two, and Show Three (2022)")
    ).toBeOnTheScreen()
  })

  it("lists the fair presentations by fair", async () => {
    await renderWithRelay({ Artist: () => recentShows })

    await fireEvent.press(screen.getByText("Recent art fair presentations"))
    expect(screen.getByText("Fair One and Booth Three")).toBeOnTheScreen()
  })

  it("renders nothing when none of the shows has a name", async () => {
    await renderWithRelay({
      Artist: () => ({
        soloShows: { edges: [{ node: { name: null, startYear: "2024", partner: null } }] },
        fairBooths: { edges: [{ node: { name: null, fair: null } }] },
      }),
    })

    expect(screen.queryByText("Recent solo shows")).not.toBeOnTheScreen()
    expect(screen.queryByText("Recent art fair presentations")).not.toBeOnTheScreen()
  })

  it("tracks toggling each row", async () => {
    await renderWithRelay({ Artist: () => recentShows })

    await fireEvent.press(screen.getByText("Recent solo shows"))
    await fireEvent.press(screen.getByText("Recent art fair presentations"))

    expect(mockTrackEvent).toHaveBeenCalledTimes(2)
    expect(mockTrackEvent.mock.calls).toMatchInlineSnapshot(`
[
  [
    {
      "action": "toggledAccordion",
      "context_module": "artistAchievements",
      "context_owner_type": "artistAbout",
      "expand": true,
      "subject": "shows",
    },
  ],
  [
    {
      "action": "toggledAccordion",
      "context_module": "artistAchievements",
      "context_owner_type": "artistAbout",
      "expand": true,
      "subject": "fair-presentations",
    },
  ],
]
`)
  })
})

const galleryOneShow = {
  name: "Show One",
  startYear: "2024",
  partner: { __typename: "Partner", name: "Gallery One" },
}

const recentShows = {
  soloShows: {
    edges: [
      { node: galleryOneShow },
      { node: galleryOneShow },
      {
        node: {
          name: "Show Two",
          startYear: null,
          partner: { __typename: "ExternalPartner", name: "Museum Two" },
        },
      },
      { node: { name: "Show Three", startYear: "2022", partner: null } },
    ],
  },
  fairBooths: {
    edges: [
      { node: { name: "Booth One", fair: { name: "Fair One" } } },
      { node: { name: "Booth Two", fair: { name: "Fair One" } } },
      { node: { name: "Booth Three", fair: null } },
    ],
  },
}
