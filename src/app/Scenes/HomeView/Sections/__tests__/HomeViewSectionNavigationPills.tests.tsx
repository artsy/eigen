import { fireEvent, screen, within } from "@testing-library/react-native"
import { HomeViewSectionNavigationPillsTestsQuery } from "__generated__/HomeViewSectionNavigationPillsTestsQuery.graphql"
import { HomeViewStoreProvider } from "app/Scenes/HomeView/HomeViewContext"
import { HomeViewSectionNavigationPills } from "app/Scenes/HomeView/Sections/HomeViewSectionNavigationPills"
import { navigate } from "app/system/navigation/navigate"
import { useIsAIContentEnabled } from "app/utils/hooks/useIsAIContentEnabled"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { graphql } from "react-relay"

// Tag every rendered SVG with a testID so icons can be found within a pill
jest.mock("react-native-svg", () => {
  const React = jest.requireActual("react")
  const actual = jest.requireActual("react-native-svg")
  const ActualSvg = actual.default
  const MockSvg = React.forwardRef((props: any, ref: any) => (
    <ActualSvg testID="svg-icon" {...props} ref={ref} />
  ))
  return { ...actual, __esModule: true, default: MockSvg, Svg: MockSvg }
})

jest.mock("app/utils/hooks/useIsAIContentEnabled", () => ({
  useIsAIContentEnabled: jest.fn(),
}))

describe("HomeViewSectionNavigationPills", () => {
  beforeEach(() => {
    jest.mocked(useIsAIContentEnabled).mockReturnValue(true)
  })

  const { renderWithRelay } = setupTestWrapper<HomeViewSectionNavigationPillsTestsQuery>({
    Component: (props) => {
      return (
        <HomeViewStoreProvider>
          <HomeViewSectionNavigationPills section={props.homeView.section} index={0} />
        </HomeViewStoreProvider>
      )
    },
    query: graphql`
      query HomeViewSectionNavigationPillsTestsQuery @relay_test_operation {
        homeView @required(action: NONE) {
          section(id: "home-view-section-quick-links") @required(action: NONE) {
            ... on HomeViewSectionNavigationPills {
              ...HomeViewSectionNavigationPills_section
            }
          }
        }
      }
    `,
  })

  describe("Art Assistant pill", () => {
    const artAssistantPills = {
      HomeViewSectionNavigationPills: () => ({
        navigationPills: [
          { icon: "FollowArtistIcon", title: "Follows", href: "/favorites", ownerType: "follows" },
          {
            icon: "SparklesMessageIcon",
            title: "Art Assistant",
            href: "/art-assistant",
            ownerType: "artAssistant",
          },
        ],
      }),
    }

    it("shows the pill when AI content is enabled", async () => {
      await renderWithRelay(artAssistantPills)

      expect(screen.getByText("Art Assistant")).toBeOnTheScreen()
    })

    it("hides the pill when AI content is not enabled", async () => {
      jest.mocked(useIsAIContentEnabled).mockReturnValue(false)

      await renderWithRelay(artAssistantPills)

      expect(screen.queryByText("Art Assistant")).not.toBeOnTheScreen()
      expect(screen.getByText("Follows")).toBeOnTheScreen()
    })

    it("hides the pill for an absolute art-assistant href when AI content is not enabled", async () => {
      jest.mocked(useIsAIContentEnabled).mockReturnValue(false)

      await renderWithRelay({
        HomeViewSectionNavigationPills: () => ({
          navigationPills: [
            {
              icon: "FollowArtistIcon",
              title: "Follows",
              href: "/favorites",
              ownerType: "follows",
            },
            {
              icon: "SparklesMessageIcon",
              title: "Art Assistant",
              href: "https://www.artsy.net/art-assistant",
              ownerType: "artAssistant",
            },
          ],
        }),
      })

      expect(screen.queryByText("Art Assistant")).not.toBeOnTheScreen()
      expect(screen.getByText("Follows")).toBeOnTheScreen()
    })
  })

  it("renders the section pills properly", async () => {
    await renderWithRelay({
      HomeViewSectionNavigationPills: () => ({
        navigationPills: [
          {
            icon: "FollowArtistIcon",
            title: "Follows",
            href: "/favorites",
            ownerType: "follows",
          },
          {
            icon: "NewAndUnsupportedIcon",
            title: "A new feature",
            href: "/new-feature",
            ownerType: "new-feature",
          },
          {
            icon: null,
            title: "Icon-less feature",
            href: "/iconless-feature",
            ownerType: "iconless-feature",
          },
        ],
      }),
    })

    let pill

    // supported icon
    expect(screen.getByText("Follows")).toBeOnTheScreen()
    pill = screen.getByTestId("pill-Follows")
    expect(within(pill).getAllByTestId("svg-icon")).toHaveLength(1)

    // unsupported icon
    expect(screen.getByText("A new feature")).toBeOnTheScreen()
    pill = screen.getByTestId("pill-A new feature")
    expect(within(pill).queryAllByTestId("svg-icon")).toHaveLength(0)

    // missing icon
    expect(screen.getByText("Icon-less feature")).toBeOnTheScreen()
    pill = screen.getByTestId("pill-Icon-less feature")
    expect(within(pill).queryAllByTestId("svg-icon")).toHaveLength(0)

    await fireEvent.press(screen.getByText("Follows"))
    expect(navigate).toHaveBeenCalledWith("/favorites")
  })
})
