import { fireEvent, screen } from "@testing-library/react-native"
import { SellUnavailableWorks } from "app/Scenes/Sell/Components/SellUnavailableWorks"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

const work = (internalID: string, artistNames: string) => ({
  internalID,
  artistNames,
  title: `${artistNames}’s work`,
  thumbnail: null,
})

describe("SellUnavailableWorks", () => {
  it("stays closed until the seller opens it", async () => {
    await renderWithWrappers(<SellUnavailableWorks works={[work("id-c3", "Artist B")]} />)

    const toggle = screen.getByRole("button", { name: /Not able to sell today/ })
    expect(toggle).toBeCollapsed()
    expect(screen.queryByText("Artist B")).not.toBeOnTheScreen()

    await fireEvent.press(toggle)

    expect(toggle).toBeExpanded()
    expect(
      screen.getByText("We can’t help with this work yet, but we’re working on it.")
    ).toBeOnTheScreen()
    expect(screen.getByText("Artist B")).toBeOnTheScreen()
    expect(screen.getByText("Why can’t Artsy help with every work?")).toBeOnTheScreen()
    expect(screen.getByText("Unique works valued under US$20,000.")).toBeOnTheScreen()
  })

  it("talks about several works", async () => {
    await renderWithWrappers(
      <SellUnavailableWorks works={[work("id-c3", "Artist B"), work("id-d5", "Artist D")]} />
    )

    await fireEvent.press(screen.getByRole("button", { name: /Not able to sell today/ }))

    expect(
      screen.getByText("We can’t help with these works yet, but we’re working on it.")
    ).toBeOnTheScreen()
    expect(screen.getByText("Artist D")).toBeOnTheScreen()
  })
})
