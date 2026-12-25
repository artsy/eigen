import { NAVBAR_HEIGHT } from "@artsy/palette-mobile"
import { screen } from "@testing-library/react-native"
import { FeatureHeaderTestsQuery } from "__generated__/FeatureHeaderTestsQuery.graphql"
import { BOTTOM_TABS_HEIGHT } from "app/Navigation/AuthenticatedRoutes/tabsConstants"
import {
  FeatureHeaderFragmentContainer,
  FeatureHeaderPlaceholder,
} from "app/Scenes/Feature/components/FeatureHeader"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { PixelRatio } from "react-native"
import { graphql } from "react-relay"

describe("FeatureHeader", () => {
  const { renderWithRelay } = setupTestWrapper<FeatureHeaderTestsQuery>({
    Component: ({ feature }) => <FeatureHeaderFragmentContainer feature={feature!} />,
    query: graphql`
      query FeatureHeaderTestsQuery @relay_test_operation {
        feature(id: "feature-id") {
          ...FeatureHeader_feature
        }
      }
    `,
  })

  const useScreenDimensionsSpy = jest.spyOn(
    jest.requireMock("app/utils/hooks"),
    "useScreenDimensions"
  )

  const setWindow = (width: number, height: number) => {
    useScreenDimensionsSpy.mockReturnValue({ width, height, safeAreaInsets: { top: 0, bottom: 0 } })
  }

  beforeEach(() => {
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(1)
  })

  afterAll(() => {
    useScreenDimensionsSpy.mockRestore()
  })

  it("has a picture as wide as the page on a narrow page", async () => {
    setWindow(402, 874)

    await renderWithRelay()

    expect(screen.getByTestId("feature-header-image")).toHaveStyle({ width: 402, height: 402 })
  })

  it("keeps room for the title below the picture on a narrow page that isn't tall", async () => {
    setWindow(466, 678)

    await renderWithRelay()

    expect(screen.getByTestId("feature-header-image")).toHaveStyle({
      width: 466,
      height: 678 - NAVBAR_HEIGHT - BOTTOM_TABS_HEIGHT - 150,
    })
  })

  it("has the picture next to the title on a wide page", async () => {
    setWindow(951, 669)

    await renderWithRelay()

    expect(screen.getByTestId("feature-header-image")).toHaveStyle({ width: 951 / 2 })
  })

  it("has a placeholder with the same layout", async () => {
    setWindow(951, 669)

    await renderWithWrappers(<FeatureHeaderPlaceholder />)

    expect(screen.root).toHaveStyle({ flexDirection: "row" })
  })
})
