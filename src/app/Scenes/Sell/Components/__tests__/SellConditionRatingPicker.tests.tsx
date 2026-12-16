import { fireEvent, screen } from "@testing-library/react-native"
import {
  SellConditionRating,
  SellConditionRatingPicker,
} from "app/Scenes/Sell/Components/SellConditionRatingPicker"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { useState } from "react"
import { ScrollView } from "react-native"

describe("SellConditionRatingPicker", () => {
  it("shows the four ratings with none checked", async () => {
    await renderWithWrappers(<SellConditionRatingPicker value={null} onChange={jest.fn()} />)

    const ratings = screen.getAllByRole("radio")
    expect(ratings).toHaveLength(4)
    ratings.forEach((rating) => expect(rating).not.toBeChecked())
  })

  it("lists the ratings from Fair to Excellent", async () => {
    await renderWithWrappers(<SellConditionRatingPicker value={null} onChange={jest.fn()} />)

    const titles = screen.getAllByRole("radio").map((rating) => rating.props.accessibilityLabel)
    expect(titles.map((label: string) => label.split(".")[0])).toEqual([
      "Fair",
      "Good",
      "Very Good",
      "Excellent",
    ])
  })

  it("describes Very Good as minor, expected wear", async () => {
    await renderWithWrappers(<SellConditionRatingPicker value={null} onChange={jest.fn()} />)

    expect(
      screen.getByText("Minor, expected wear consistent with age; no conservation needed.")
    ).toBeOnTheScreen()
  })

  it("checks the current rating", async () => {
    await renderWithWrappers(<SellConditionRatingPicker value="VERY_GOOD" onChange={jest.fn()} />)

    expect(screen.getByRole("radio", { name: /^Very Good\./ })).toBeChecked()
    expect(screen.getByRole("radio", { name: /^Fair\./ })).not.toBeChecked()
  })

  it("reports the rating the user presses", async () => {
    const onChange = jest.fn()
    await renderWithWrappers(<SellConditionRatingPicker value={null} onChange={onChange} />)

    await fireEvent.press(screen.getByRole("radio", { name: /^Good\./ }))

    expect(onChange).toHaveBeenCalledWith("GOOD")
  })

  describe("scrolling to the saved rating", () => {
    const scrollTo = jest.spyOn(ScrollView.prototype, "scrollTo")
    const CARD_STEP = 160 + 10

    beforeEach(() => scrollTo.mockClear())

    const layOut = () =>
      fireEvent(screen.getAllByRole("radio")[0], "contentSizeChange", 4 * CARD_STEP, 200)

    it("scrolls the saved rating into view once the list is laid out", async () => {
      await renderWithWrappers(<SellConditionRatingPicker value="EXCELLENT" onChange={jest.fn()} />)

      await layOut()

      expect(scrollTo).toHaveBeenCalledTimes(1)
      expect(scrollTo).toHaveBeenCalledWith({ x: 3 * CARD_STEP, animated: false })
    })

    it.each([
      ["the first rating", "FAIR" as const],
      ["no rating", null],
    ])("stays at the start with %s", async (_label, value) => {
      await renderWithWrappers(<SellConditionRatingPicker value={value} onChange={jest.fn()} />)

      await layOut()

      expect(scrollTo).not.toHaveBeenCalled()
    })

    it("doesn’t move the list when the user picks a rating", async () => {
      const Picker = () => {
        const [rating, setRating] = useState<SellConditionRating | null>(null)
        return <SellConditionRatingPicker value={rating} onChange={setRating} />
      }
      await renderWithWrappers(<Picker />)
      await layOut()

      await fireEvent.press(screen.getByRole("radio", { name: /^Excellent\./ }))
      await layOut()

      expect(screen.getByRole("radio", { name: /^Excellent\./ })).toBeChecked()
      expect(scrollTo).not.toHaveBeenCalled()
    })
  })
})
