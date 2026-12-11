import { fireEvent, screen } from "@testing-library/react-native"
import { ArtAssistantSearchChip } from "app/Components/GlobalSearchInput/ArtAssistantSearchChip"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"

describe("ArtAssistantSearchChip", () => {
  it("shows the query in quotes", async () => {
    await renderWithWrappers(
      <ArtAssistantSearchChip query=" Blue paintings " onPress={jest.fn()} />
    )

    expect(screen.getByText("Ask Art Assistant")).toBeOnTheScreen()
    expect(screen.getByText("“Blue paintings”")).toBeOnTheScreen()
  })

  it("calls onPress when tapped", async () => {
    const onPress = jest.fn()

    await renderWithWrappers(<ArtAssistantSearchChip query="Blue paintings" onPress={onPress} />)

    await fireEvent.press(screen.getByLabelText("Ask Art Assistant: “Blue paintings”"))

    expect(onPress).toHaveBeenCalledTimes(1)
  })
})
