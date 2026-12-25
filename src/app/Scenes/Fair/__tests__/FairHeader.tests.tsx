import { NAVBAR_HEIGHT } from "@artsy/palette-mobile"
import { screen } from "@testing-library/react-native"
import { BOTTOM_TABS_HEIGHT } from "app/Navigation/AuthenticatedRoutes/tabsConstants"
import { FairHeader } from "app/Scenes/Fair/Components/FairHeader"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { PixelRatio } from "react-native"
import { graphql } from "react-relay"

describe("FairHeader", () => {
  const { renderWithRelay } = setupTestWrapper({
    Component: FairHeader,
    query: graphql`
      query FairHeaderTestsQuery @relay_test_operation {
        fair(id: "fair-id") {
          ...FairHeader_fair
        }
      }
    `,
  })

  it("renders", async () => {
    await renderWithRelay()

    expect(screen.getByText(/mock-value-for-field-"name"/)).toBeOnTheScreen()
    expect(screen.getByText(/mock-value-for-field-"exhibitionPeriod"/)).toBeOnTheScreen()
  })

  it("renders the fair title", async () => {
    await renderWithRelay({ Fair: () => ({ name: "Art Basel Hong Kong 2020" }) })

    expect(screen.getByText("Art Basel Hong Kong 2020")).toBeOnTheScreen()
  })

  it("keeps room for the text below the picture in a window that isn't tall", async () => {
    jest.spyOn(PixelRatio, "getFontScale").mockReturnValue(1)
    // The window is 550 tall in tests, with a safe area of 20 at the top
    const pageHeight = 550 - 20 - NAVBAR_HEIGHT - BOTTOM_TABS_HEIGHT

    await renderWithRelay({ Fair: () => ({ image: { aspectRatio: 1 } }) })

    expect(screen.getByTestId("fair-header-image")).toHaveStyle({ height: pageHeight - 130 })
  })

  it("renders the fair icon", async () => {
    await renderWithRelay({
      Fair: () => ({
        profile: {
          icon: {
            imageUrl: "https://testing.artsy.net/art-basel-hong-kong-icon",
          },
        },
      }),
    })

    expect(screen.getByTestId("fair-profile-image")).toBeOnTheScreen()
  })

  it("displays the timing info", async () => {
    await renderWithRelay({
      Fair: () => ({
        endAt: "2020-09-19T08:00:00+00:00",
      }),
    })

    expect(screen.getByText("Closed")).toBeOnTheScreen()
  })

  it("does not render the timing info for evergreen fairs", async () => {
    await renderWithRelay({
      Fair: () => ({
        isEvergreen: true,
        endAt: "2020-09-19T08:00:00+00:00",
      }),
    })

    expect(screen.queryByText("Closed")).not.toBeOnTheScreen()
  })

  it("displays a custom subheader", async () => {
    await renderWithRelay({
      Fair: () => ({
        isEvergreen: true,
        tagline: "Your Chance to Own an Icon",
      }),
    })

    expect(screen.getByText("Your Chance to Own an Icon")).toBeOnTheScreen()
  })
})
