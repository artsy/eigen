import { act, screen } from "@testing-library/react-native"
import { LineGraph } from "app/Components/LineGraph/LineGraph"
import { _AVAILABLE_MEDIUMS, testChartData } from "app/Components/LineGraph/testHelpers"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { useState } from "react"

// The chart renders SVG only, so render it as a host element we can find
jest.mock("app/Components/LineGraph/LineGraphChart", () => {
  const { View } = require("react-native")
  return {
    LineGraphChart: ({
      chartHeight,
      chartWidth,
    }: {
      chartHeight?: number
      chartWidth?: number
    }) => <View testID="line-graph-chart" style={{ height: chartHeight, width: chartWidth }} />,
  }
})

describe(LineGraph, () => {
  it("renders correctly", async () => {
    await renderWithWrappers(
      <LineGraph
        data={testChartData}
        bands={[{ name: "3 yrs" }, { name: "8 yrs" }]}
        categories={_AVAILABLE_MEDIUMS.map((a) => ({ name: a, color: "#BBBBBB" }))}
        onBandSelected={jest.fn()}
        showHighlights
        selectedCategory={_AVAILABLE_MEDIUMS[0]}
        onCategorySelected={(category) => console.log("SELECTED CATEGORY", category)}
        onXHighlightPressed={jest.fn()}
      />
    )
    // header
    expect(screen.getByText(testChartData.dataMeta.title!)).toBeOnTheScreen()
    expect(screen.getByText(testChartData.dataMeta.description!)).toBeOnTheScreen()
    // chart
    expect(screen.getByTestId("line-graph-chart")).toBeOnTheScreen()
    // bands
    expect(screen.getAllByTestId("band")).toHaveLength(2)
    expect(screen.getByText("3 yrs")).toBeOnTheScreen()
    // category picker
    expect(screen.getByTestId("line-graph-category-picker")).toBeOnTheScreen()
  })

  it("Does not render CategoryPicker if there are no categories", async () => {
    await renderWithWrappers(
      <LineGraph
        data={testChartData}
        bands={[{ name: "3 yrs" }, { name: "8 yrs" }]}
        onBandSelected={jest.fn()}
        showHighlights
        selectedCategory={_AVAILABLE_MEDIUMS[0]}
        onCategorySelected={jest.fn()}
        onXHighlightPressed={jest.fn()}
      />
    )
    const categoryTabs = screen.queryByTestId("line-graph-category-picker")
    expect(categoryTabs).toBe(null)
  })

  it("follows the size it gets while it is on the screen", async () => {
    let setSize: (size: { width: number; height: number }) => void
    const GraphInAWindow = () => {
      const [size, updateSize] = useState({ width: 466, height: 301 })
      setSize = updateSize

      return (
        <LineGraph
          data={testChartData}
          bands={[{ name: "3 yrs" }, { name: "8 yrs" }]}
          onBandSelected={jest.fn()}
          chartWidth={size.width}
          chartHeight={size.height}
        />
      )
    }

    await renderWithWrappers(<GraphInAWindow />)
    expect(screen.getByTestId("line-graph-chart")).toHaveStyle({ width: 466, height: 301 })

    await act(async () => setSize({ width: 951, height: 297 }))
    expect(screen.getByTestId("line-graph-chart")).toHaveStyle({ width: 951, height: 297 })
  })
})
