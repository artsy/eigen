import "@shopify/flash-list/jestSetup"
import { screen, waitFor } from "@testing-library/react-native"
import { ArticlesScreen } from "app/Scenes/Articles/Articles"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"

// Everywhere else it is mocked with a FlatList, which asks for the next page at other times
jest.mock("@shopify/flash-list", () => jest.requireActual("@shopify/flash-list"))

describe("Articles", () => {
  const { renderWithRelay } = setupTestWrapper({
    Component: () => <ArticlesScreen />,
  })

  it("renders articles", async () => {
    await renderWithRelay({
      Query: () => ({
        articlesConnection: {
          edges: [
            {
              node: {
                internalID: "article-1",
                byline: "Sebastián Meltz-Collazo",
                thumbnailTitle: "The Galleries Championing Artists from the Caribbean Region",
              },
            },
            {
              node: {
                internalID: "article-2",
                byline: "Artsy Editorial",
                thumbnailTitle: "5 Artists on Our Radar This June",
              },
            },
          ],
        },
      }),
    })

    await waitFor(
      () => expect(screen.queryByTestId("articles-screen-placeholder")).not.toBeOnTheScreen(),
      { timeout: 15000 }
    )

    expect(screen.getByText("Sebastián Meltz-Collazo")).toBeTruthy()
    expect(
      screen.getByText("The Galleries Championing Artists from the Caribbean Region")
    ).toBeTruthy()
    expect(screen.getByText("5 Artists on Our Radar This June")).toBeTruthy()
  })

  it("doesn't ask again without end when the next page fails to load", async () => {
    const { env, mockRejectLastOperation } = await renderWithRelay({
      ArticleConnection: () => ({
        pageInfo: { hasNextPage: true, endCursor: "cursor" },
        edges: [{ node: { internalID: "article-1" } }],
      }),
    })

    let failures = 0
    while (env.mock.getAllOperations().length > 0 && failures < 5) {
      await mockRejectLastOperation(new Error("offline"))
      failures++
    }

    expect(failures).toBe(1)
  })
})
