import { OwnerType } from "@artsy/cohesion"
import { fireEvent, screen, waitFor } from "@testing-library/react-native"
import {
  SavedSearchEntity,
  SearchCriteriaAttributes,
} from "app/Components/ArtworkFilter/SavedSearch/types"
import {
  SavedSearchStoreProvider,
  savedSearchModel,
} from "app/Scenes/SavedSearchAlert/SavedSearchStore"
import { AlertPriceRangeScreenQueryRenderer } from "app/Scenes/SavedSearchAlert/screens/AlertPriceRangeScreen"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"

// We don't care about Histogram internals, but we want to know with what props it was rendered
jest.mock("@artsy/palette-mobile", () => {
  const { Text } = jest.requireActual("react-native")
  return {
    ...jest.requireActual("@artsy/palette-mobile"),
    Histogram: (props: any) => {
      return (
        <>
          <Text testID="histogramRange">{JSON.stringify(props.selectedRange)}</Text>
          <Text testID="histogramBars">{JSON.stringify(props.bars)}</Text>
        </>
      )
    },
  }
})

const goBackMock = jest.fn()
const navigationMock = {
  goBack: goBackMock,
}

describe("AlertPriceRangeScreen", () => {
  const { renderWithRelay } = setupTestWrapper({
    Component: () => {
      return (
        <SavedSearchStoreProvider
          runtimeModel={{
            ...savedSearchModel,
            attributes: attributes as SearchCriteriaAttributes,
            entity: savedSearchEntity,
          }}
        >
          <AlertPriceRangeScreenQueryRenderer
            route={null as any}
            navigation={navigationMock as any}
          />
        </SavedSearchStoreProvider>
      )
    },
  })

  it("renders PriceRangeContainer with the correct props", async () => {
    await renderWithRelay({
      Artist: () => artist,
    })

    // wait for suspense to go away
    await waitFor(() =>
      expect(screen.queryByTestId("alert-price-range-spinner")).not.toBeOnTheScreen()
    )

    expect(screen.getByText("Set price range you are interested in")).toBeTruthy()

    const histogramRangeJson = screen.getByTestId("histogramRange")
    const histogramBarsJson = screen.getByTestId("histogramBars")
    // eslint-disable-next-line
    const histogramRange = JSON.parse(histogramRangeJson.children[0] as string)
    // eslint-disable-next-line
    const histogramBars = JSON.parse(histogramBarsJson.children[0] as string)

    expect(histogramRange[0]).toEqual(800)
    expect(histogramRange[1]).toEqual(1500)
    expect(histogramBars[0]).toEqual({ count: 1288, value: 0 })
    expect(histogramBars[1]).toEqual({ count: 483, value: 50000 })
  })

  it("Clear button clears input fields", async () => {
    await renderWithRelay({
      Artist: () => artist,
    })

    // wait for suspense to go away
    await waitFor(() =>
      expect(screen.queryByTestId("alert-price-range-spinner")).not.toBeOnTheScreen()
    )

    const minInput = screen.getByTestId("price-min-input")
    const maxInput = screen.getByTestId("price-max-input")

    expect(minInput.props.value).toBe("800")
    expect(maxInput.props.value).toBe("1500")

    const clearButton = screen.getByText("Clear")
    await fireEvent.press(clearButton)

    expect(minInput.props.value).toBe("")
    expect(maxInput.props.value).toBe("")
  })

  it("Set Price Range button sets price range attribute, navigates back and saves recent price range", async () => {
    await renderWithRelay({
      Artist: () => artist,
    })

    // wait for suspense to go away
    await waitFor(() =>
      expect(screen.queryByTestId("alert-price-range-spinner")).not.toBeOnTheScreen()
    )

    const submitButton = screen.getByText("Set Price Range")
    await fireEvent.press(submitButton)

    expect(goBackMock).toHaveBeenCalledTimes(1)
  })

  it("shows an error and doesn't set the price range when max is lower than min", async () => {
    goBackMock.mockClear()

    await renderWithRelay({
      Artist: () => artist,
    })

    // wait for suspense to go away
    await waitFor(() =>
      expect(screen.queryByTestId("alert-price-range-spinner")).not.toBeOnTheScreen()
    )

    const maxInput = screen.getByTestId("price-max-input")
    await fireEvent(maxInput, "focus")
    await fireEvent.changeText(maxInput, "799")

    // The error waits until the user leaves the Max input, but the button is disabled right away
    expect(screen.queryByText("Max price can’t be lower than min price")).not.toBeOnTheScreen()

    await fireEvent(maxInput, "blur")

    expect(screen.getByText("Max price can’t be lower than min price")).toBeOnTheScreen()

    await fireEvent.press(screen.getByText("Set Price Range"))

    expect(goBackMock).not.toHaveBeenCalled()
  })
})

const savedSearchEntity: SavedSearchEntity = {
  artists: [{ id: "artistID", name: "artistName" }],
  owner: {
    type: OwnerType.artist,
    id: "ownerId",
    slug: "ownerSlug",
  },
}
const attributes: SearchCriteriaAttributes = {
  artistIDs: ["artistID"],
  priceRange: "800-1500",
}

const artist = {
  filterArtworksConnection: {
    aggregations: [
      {
        slice: "SIMPLE_PRICE_HISTOGRAM",
        counts: [
          {
            count: 1288,
            name: "0",
            value: "0",
          },
          {
            count: 483,
            name: "50000",
            value: "50000",
          },
        ],
      },
    ],
  },
}
