import { fireEvent, screen } from "@testing-library/react-native"
import {
  SellSelectionNoteBottomSheet,
  SellSelectionWork,
} from "app/Scenes/Sell/Components/SellSelectionNoteBottomSheet"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { Alert } from "react-native"

const sellableWork: SellSelectionWork = {
  internalID: "id-a2",
  artistNames: "Artist A",
  title: "Sellable Work",
  thumbnail: null,
}
const unsellableWork: SellSelectionWork = {
  internalID: "id-c3",
  artistNames: "Artist B",
  title: "Unsellable Work",
  thumbnail: null,
}

const renderSheet = (props: Partial<React.ComponentProps<typeof SellSelectionNoteBottomSheet>>) =>
  renderWithWrappers(
    <SellSelectionNoteBottomSheet
      visible
      sellableWorks={[sellableWork]}
      unsellableWorks={[unsellableWork]}
      selectedWorkIDs={["id-a2", "id-c3"]}
      onToggleWork={jest.fn()}
      onSelectAllWorks={jest.fn()}
      onProceed={jest.fn()}
      onDismiss={jest.fn()}
      {...props}
    />
  )

describe("SellSelectionNoteBottomSheet", () => {
  beforeEach(() => {
    jest.spyOn(Alert, "alert").mockImplementation(() => undefined)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("shows the heading, the US note and the sellable works", async () => {
    await renderSheet({})

    expect(screen.getByText("We can help with these works today")).toBeOnTheScreen()
    expect(
      screen.getByText(/We can only support works located in the US right now\./)
    ).toBeOnTheScreen()
    expect(
      screen.getByText(/Please tick each work below to confirm it is currently located in the US\./)
    ).toBeOnTheScreen()
    expect(screen.getByText("Learn more")).toBeOnTheScreen()
    expect(screen.getByText("Select all")).toBeOnTheScreen()
    expect(screen.getByRole("checkbox", { name: "Artist A, Sellable Work" })).toBeChecked()
    expect(screen.getByText("Proceed to Listing")).toBeOnTheScreen()
  })

  it("shows what Learn more will do once it exists", async () => {
    await renderSheet({})

    await fireEvent.press(screen.getByText("Learn more"))

    expect(Alert.alert).toHaveBeenCalledWith("Not yet implemented")
  })

  describe("Select all", () => {
    it("is checked when every sellable work is ticked and unticks them on press", async () => {
      const onSelectAllWorks = jest.fn()
      await renderSheet({ onSelectAllWorks })

      expect(screen.getByRole("checkbox", { name: "Select all" })).toBeChecked()

      await fireEvent.press(screen.getByRole("checkbox", { name: "Select all" }))
      expect(onSelectAllWorks).toHaveBeenCalledWith(false)
    })

    it("ticks every sellable work when some are unticked", async () => {
      const onSelectAllWorks = jest.fn()
      await renderSheet({ selectedWorkIDs: [], onSelectAllWorks })

      expect(screen.getByRole("checkbox", { name: "Select all" })).not.toBeChecked()

      await fireEvent.press(screen.getByRole("checkbox", { name: "Select all" }))
      expect(onSelectAllWorks).toHaveBeenCalledWith(true)
    })
  })

  describe("Not able to sell today card", () => {
    it("starts closed", async () => {
      await renderSheet({})

      expect(screen.getByText("Not able to sell today")).toBeOnTheScreen()
      expect(screen.queryByText("Unsellable Work")).not.toBeOnTheScreen()
      expect(screen.queryByText("Why can’t Artsy help with every work?")).not.toBeOnTheScreen()
    })

    it("opens and closes on press", async () => {
      await renderSheet({})

      await fireEvent.press(screen.getByText("Not able to sell today"))

      expect(
        screen.getByText("We can’t help with this work yet, but we’re working on it.")
      ).toBeOnTheScreen()
      expect(screen.getByText("Unsellable Work")).toBeOnTheScreen()
      expect(screen.getByText("Why can’t Artsy help with every work?")).toBeOnTheScreen()
      expect(
        screen.getByText(
          "We review each work individually against the ways we can sell today. Some works aren’t a good fit for these yet, and we’re adding support for more over time."
        )
      ).toBeOnTheScreen()
      expect(screen.getByText("What can Artsy support?")).toBeOnTheScreen()
      expect(screen.getByText("Unique works valued under US$20,000.")).toBeOnTheScreen()
      expect(screen.getAllByRole("checkbox")).toHaveLength(2)

      await fireEvent.press(screen.getByText("Not able to sell today"))

      expect(screen.queryByText("Unsellable Work")).not.toBeOnTheScreen()
    })

    it("is replaced by the explanation when every work can be sold", async () => {
      await renderSheet({ unsellableWorks: [], selectedWorkIDs: ["id-a2"] })

      expect(screen.queryByText("Not able to sell today")).not.toBeOnTheScreen()
      expect(screen.getByText("Why can’t Artsy help with every work?")).toBeOnTheScreen()
      expect(screen.getByText("Unique works valued under US$20,000.")).toBeOnTheScreen()
    })
  })

  it("hides the sellable list when nothing can be sold", async () => {
    await renderSheet({ sellableWorks: [], selectedWorkIDs: ["id-c3"] })

    expect(screen.queryByText("Select all")).not.toBeOnTheScreen()
    expect(screen.getByText("Proceed to Listing")).toBeDisabled()
  })

  it("reports ticks and proceeds while a sellable work is ticked", async () => {
    const onToggleWork = jest.fn()
    const onProceed = jest.fn()
    await renderSheet({ onToggleWork, onProceed })

    await fireEvent.press(screen.getByRole("checkbox", { name: "Artist A, Sellable Work" }))
    expect(onToggleWork).toHaveBeenCalledWith("id-a2")

    await fireEvent.press(screen.getByText("Proceed to Listing"))
    expect(onProceed).toHaveBeenCalledTimes(1)
  })

  it("disables Proceed once every sellable work is unticked", async () => {
    await renderSheet({ selectedWorkIDs: ["id-c3"] })

    expect(screen.getByRole("checkbox", { name: "Artist A, Sellable Work" })).not.toBeChecked()
    expect(screen.getByText("Proceed to Listing")).toBeDisabled()
  })
})
