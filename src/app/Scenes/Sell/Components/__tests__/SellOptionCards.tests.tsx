import { fireEvent, screen } from "@testing-library/react-native"
import { SellOptionCards } from "app/Scenes/Sell/Components/SellOptionCards"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

const OPTIONS = [
  { value: "A", title: "Option A", description: "The first option." },
  { value: "B", title: "Option B", description: "The second option.", tag: "Often sells faster" },
]

describe("SellOptionCards", () => {
  it("checks only the current option", async () => {
    await renderWithWrappers(<SellOptionCards options={OPTIONS} value="B" onChange={jest.fn()} />)

    expect(screen.getByRole("radio", { name: /^Option A\./ })).not.toBeChecked()
    expect(screen.getByRole("radio", { name: /^Option B\./ })).toBeChecked()
  })

  it("shows a tag only on the options that have one, and reads it out", async () => {
    await renderWithWrappers(
      <SellOptionCards options={OPTIONS} value={null} onChange={jest.fn()} />
    )

    expect(screen.getAllByText("Often sells faster")).toHaveLength(1)
    expect(
      screen.getByRole("radio", { name: "Option B. The second option. Often sells faster." })
    ).toBeOnTheScreen()
    expect(screen.getByRole("radio", { name: "Option A. The first option." })).toBeOnTheScreen()
  })

  it("reports the option the user presses", async () => {
    const onChange = jest.fn()
    await renderWithWrappers(<SellOptionCards options={OPTIONS} value={null} onChange={onChange} />)

    await fireEvent.press(screen.getByRole("radio", { name: /^Option A\./ }))

    expect(onChange).toHaveBeenCalledWith("A")
  })

  it("ignores presses while disabled", async () => {
    const onChange = jest.fn()
    await renderWithWrappers(
      <SellOptionCards options={OPTIONS} value={null} onChange={onChange} disabled />
    )

    await fireEvent.press(screen.getByRole("radio", { name: /^Option A\./ }))

    expect(screen.getByRole("radio", { name: /^Option A\./ })).toBeDisabled()
    expect(onChange).not.toHaveBeenCalled()
  })
})
