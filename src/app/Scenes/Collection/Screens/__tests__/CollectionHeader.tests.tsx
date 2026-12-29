import { screen } from "@testing-library/react-native"
import { CollectionHeaderTestsQuery } from "__generated__/CollectionHeaderTestsQuery.graphql"
import { CollectionFixture } from "app/Scenes/Collection/Components/__fixtures__/CollectionFixture"
import { CollectionHeader } from "app/Scenes/Collection/Screens/CollectionHeader"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

describe("collection header", () => {
  const { renderWithRelay } = setupTestWrapper<CollectionHeaderTestsQuery>({
    Component: ({ marketingCollection }) => <CollectionHeader collection={marketingCollection!} />,
    query: graphql`
      query CollectionHeaderTestsQuery @relay_test_operation {
        marketingCollection(slug: "street-art-now") {
          ...CollectionHeader_collection
        }
      }
    `,
  })

  it("doesn't render a header image", async () => {
    await renderWithRelay({ MarketingCollection: () => CollectionFixture })

    expect(screen.queryByTestId("header-image")).not.toBeOnTheScreen()
  })

  it("passes the collection header title to collection header", async () => {
    await renderWithRelay({ MarketingCollection: () => CollectionFixture })

    expect(screen.getByText("Street Art Now")).toBeOnTheScreen()
  })
})
