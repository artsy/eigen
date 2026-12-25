import { act } from "@testing-library/react-native"
import { ChartGestureObservable } from "app/Components/LineGraph/LineGraphChart"
import { ScatterDataPointContainer } from "app/Components/LineGraph/ScatterPointsContainers"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { useState } from "react"

describe(ScatterDataPointContainer, () => {
  it("reports where the point is now when the chart has changed its size", async () => {
    const updateLastPressedDatum = jest.fn()
    let setX: (x: number) => void
    const PointInAChart = () => {
      const [x, updateX] = useState(426)
      setX = updateX

      // Victory adds these props to the component
      const victoryProps = { x, y: 100, datum: { x: 2021, y: 1 } }

      return (
        <ScatterDataPointContainer
          {...victoryProps}
          size={4}
          updateLastPressedDatum={updateLastPressedDatum}
        />
      )
    }

    await renderWithWrappers(<PointInAChart />)
    ChartGestureObservable.next({ x: 2021, y: 0 })
    expect(updateLastPressedDatum).toHaveBeenLastCalledWith(expect.objectContaining({ left: 416 }))

    await act(async () => setX(911))
    ChartGestureObservable.next({ x: 2021, y: 0 })
    expect(updateLastPressedDatum).toHaveBeenLastCalledWith(expect.objectContaining({ left: 901 }))
  })
})
