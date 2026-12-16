import { act, fireEvent, screen } from "@testing-library/react-native"
import { ListingRow_resaleSubmission$data } from "__generated__/ListingRow_resaleSubmission.graphql"
import { MyCollectionListingsTestsQuery } from "__generated__/MyCollectionListingsTestsQuery.graphql"
import {
  MyCollectionListings,
  MyCollectionListingsEmptyState,
  MyCollectionListingsQueryRenderer,
} from "app/Scenes/MyCollection/MyCollectionListings"
import { navigate } from "app/system/navigation/navigate"
import { getMockRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { refreshMyCollection } from "app/utils/refreshHelpers"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"
import { MockPayloadGenerator } from "relay-test-utils"

type ResaleSubmissionNode = Omit<ListingRow_resaleSubmission$data, " $fragmentType"> & {
  internalID: string
}

const resaleSubmission = (overrides: {
  id: string
  channel?: ResaleSubmissionNode["channel"]
  isEditable?: boolean
  missingRequirements?: string[]
  artistNames?: string
  priceListed?: string
  state?: ResaleSubmissionNode["state"]
  statusMessage?: string
}): { node: ResaleSubmissionNode } => ({
  node: {
    internalID: overrides.id,
    isEditable: overrides.isEditable ?? false,
    missingRequirements: overrides.missingRequirements ?? [],
    priceListed: overrides.priceListed ? { display: overrides.priceListed } : null,
    channel: overrides.channel ?? "MARKETPLACE",
    state: overrides.state ?? "LISTED",
    statusMessage: overrides.statusMessage ?? "Submitted",
    submittedArtwork: {
      artistNames: overrides.artistNames ?? "Artist Name",
      title: `Title ${overrides.id}`,
      date: "2020",
      image: null,
    },
  },
})

describe("MyCollectionListings", () => {
  const { renderWithRelay } = setupTestWrapper<MyCollectionListingsTestsQuery>({
    Component: ({ me }) => <MyCollectionListings me={me} />,
    query: graphql`
      query MyCollectionListingsTestsQuery @relay_test_operation {
        me @required(action: NONE) {
          ...MyCollectionListings_me
        }
      }
    `,
  })

  it("renders artist, title, price and channel for each submission", async () => {
    await renderWithRelay({
      Me: () => ({
        resaleSubmissionsConnection: {
          edges: [
            resaleSubmission({
              id: "1",
              artistNames: "Pablo Picasso",
              channel: "MARKETPLACE",
              priceListed: "US$3,200",
            }),
            resaleSubmission({
              id: "2",
              artistNames: "Andy Warhol",
              channel: "AUCTION",
            }),
          ],
        },
      }),
    })

    expect(screen.getAllByTestId("my-collection-listing-row")).toHaveLength(2)
    expect(screen.getByText("Pablo Picasso")).toBeOnTheScreen()
    expect(screen.getByText("Title 1, 2020")).toBeOnTheScreen()
    expect(screen.getByText("US$3,200 asking price")).toBeOnTheScreen()
    expect(screen.getByText("Artsy Listing")).toBeOnTheScreen()
    expect(screen.getByText("Andy Warhol")).toBeOnTheScreen()
    expect(screen.getByText("Artnet Auction")).toBeOnTheScreen()
    expect(screen.queryByText("Continue listing")).not.toBeOnTheScreen()
    expect(screen.queryByText("Thought about selling?")).not.toBeOnTheScreen()
  })

  it("shows Metaphysics’ status message on each submission", async () => {
    await renderWithRelay({
      Me: () => ({
        resaleSubmissionsConnection: {
          edges: [
            resaleSubmission({
              id: "1",
              channel: null,
              state: "REJECTED",
              statusMessage: "Previously rejected",
            }),
            resaleSubmission({ id: "2", state: "ACCEPTED", statusMessage: "In progress" }),
            resaleSubmission({ id: "3", state: "LISTED", statusMessage: "Submitted" }),
          ],
        },
      }),
    })

    expect(screen.getByText("Previously rejected")).toBeOnTheScreen()
    expect(screen.getByText("In progress")).toBeOnTheScreen()
    expect(screen.getByText("Submitted")).toBeOnTheScreen()
  })

  it("shows the channel above the artist", async () => {
    await renderWithRelay({
      Me: () => ({
        resaleSubmissionsConnection: {
          edges: [
            resaleSubmission({
              id: "1",
              artistNames: "Andy Warhol",
              channel: "AUCTION",
              statusMessage: "In review",
            }),
          ],
        },
      }),
    })

    expect(screen.getAllByText(/./)[0]).toBe(screen.getByText("Artnet Auction"))
  })

  it("opens the Sell flow from Continue submission on an in-progress submission", async () => {
    await renderWithRelay({
      Me: () => ({
        resaleSubmissionsConnection: {
          edges: [
            resaleSubmission({
              id: "submission-3",
              channel: "AUCTION",
              state: "ACCEPTED",
              statusMessage: "In progress",
              isEditable: true,
              missingRequirements: ["packaging"],
            }),
          ],
        },
      }),
    })

    await fireEvent.press(screen.getByText("Continue submission"))

    expect(navigate).toHaveBeenCalledWith("/my-collection/sell", {
      passProps: { resaleSubmissionID: "submission-3" },
    })
    expect(navigate).not.toHaveBeenCalledWith("/my-collection/resale-submissions/submission-3")
  })

  it.each<[string, Partial<Parameters<typeof resaleSubmission>[0]>]>([
    ["a complete accepted submission", { state: "ACCEPTED", isEditable: true }],
    [
      "a submission that can’t be edited",
      { state: "ACCEPTED", missingRequirements: ["packaging"] },
    ],
    [
      "a submission in review",
      { state: "AUCTION_REVIEW", isEditable: true, missingRequirements: ["packaging"] },
    ],
  ])("leaves out Continue submission for %s", async (_, overrides) => {
    await renderWithRelay({
      Me: () => ({
        resaleSubmissionsConnection: {
          edges: [resaleSubmission({ id: "1", channel: "AUCTION", ...overrides })],
        },
      }),
    })

    expect(screen.getByTestId("my-collection-listing-row")).toBeOnTheScreen()
    expect(screen.queryByText("Continue submission")).not.toBeOnTheScreen()
  })

  it("opens the listing when a row is tapped", async () => {
    await renderWithRelay({
      Me: () => ({
        resaleSubmissionsConnection: {
          edges: [resaleSubmission({ id: "submission-7" })],
        },
      }),
    })

    await fireEvent.press(screen.getByTestId("my-collection-listing-row"))

    expect(navigate).toHaveBeenCalledWith("/my-collection/resale-submissions/submission-7")
  })

  it("shows the empty state when there are no submissions", async () => {
    await renderWithRelay({
      Me: () => ({ resaleSubmissionsConnection: { edges: [] } }),
    })

    expect(screen.getByText("Thought about selling?")).toBeOnTheScreen()
    expect(screen.queryByTestId("my-collection-listing-row")).not.toBeOnTheScreen()
  })
})

describe("MyCollectionListingsEmptyState", () => {
  it("invites the collector to sell and opens the sell flow", async () => {
    await renderWithWrappers(<MyCollectionListingsEmptyState />)

    expect(screen.getByText("Thought about selling?")).toBeOnTheScreen()
    expect(screen.getByText("BETA")).toBeOnTheScreen()
    expect(
      screen.getByText(
        "Tell us which works you’ve considered selling. Our auction specialists will review each one and guide you through the sale."
      )
    ).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Sell with us"))

    expect(navigate).toHaveBeenCalledWith("/my-collection/sell")
  })
})

describe("MyCollectionListingsQueryRenderer", () => {
  it("keeps the rows on screen while My Collection refreshes", async () => {
    const env = getMockRelayEnvironment()

    await renderWithWrappers(<MyCollectionListingsQueryRenderer />)

    await act(() => {
      env.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Me: () => ({
            resaleSubmissionsConnection: {
              edges: [resaleSubmission({ id: "1" })],
            },
          }),
        })
      )
    })
    expect(await screen.findByText("Title 1, 2020")).toBeOnTheScreen()

    await act(() => refreshMyCollection())

    expect(env.mock.getMostRecentOperation().request.node.operation.name).toBe(
      "MyCollectionListingsRefetchQuery"
    )
    expect(screen.getByText("Title 1, 2020")).toBeOnTheScreen()
  })

  it("shows the failure view when me is null", async () => {
    const env = getMockRelayEnvironment()

    await renderWithWrappers(<MyCollectionListingsQueryRenderer />)

    await act(() => {
      env.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, { Query: () => ({ me: null }) })
      )
    })

    expect(await screen.findByText("Unable to load")).toBeOnTheScreen()
  })

  it("shows the failure view when the submissions connection is null", async () => {
    const env = getMockRelayEnvironment()

    await renderWithWrappers(<MyCollectionListingsQueryRenderer />)

    await act(() => {
      env.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Me: () => ({ resaleSubmissionsConnection: null }),
        })
      )
    })

    expect(await screen.findByText("Unable to load")).toBeOnTheScreen()
  })
})
