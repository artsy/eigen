import { ScreenDimensionsProvider, Text, Theme } from "@artsy/palette-mobile"
import "@shopify/flash-list/jestSetup"
import { act, render, renderHook, screen } from "@testing-library/react-native"
import { CardsWithMetaDataList, useNumColumns } from "app/Components/Cards/CardWithMetaData"
import { useEffect, useState } from "react"
import { Dimensions } from "react-native"

// Everywhere else it is mocked with a FlatList, which can't change its number of columns
jest.mock("@shopify/flash-list", () => jest.requireActual("@shopify/flash-list"))

const wrapper: React.FC<React.PropsWithChildren> = ({ children }) => (
  <Theme>
    <ScreenDimensionsProvider>{children}</ScreenDimensionsProvider>
  </Theme>
)

const initialWindow = Dimensions.get("window")

const resizeWindow = (width: number, height: number) => {
  Dimensions.set({ window: { ...initialWindow, width, height } })
}

afterEach(async () => {
  await act(() => Dimensions.set({ window: initialWindow }))
})

describe("useNumColumns", () => {
  it.each([
    [1, "phone", 402, 874],
    [1, "narrow tablet window", 504, 700],
    [2, "small tablet", 744, 1133],
    [2, "large tablet", 1032, 1376],
    [3, "small tablet on its side", 1080, 810],
    [3, "large tablet on its side", 1376, 1032],
    [3, "very wide window", 1920, 1080],
  ])("is %i for a %s", async (columns, _, width, height) => {
    resizeWindow(width, height)

    const { result } = await renderHook(() => useNumColumns(), { wrapper })

    expect(result.current).toBe(columns)
  })

  it("follows the window when it changes size", async () => {
    resizeWindow(466, 678)

    const { result } = await renderHook(() => useNumColumns(), { wrapper })
    expect(result.current).toBe(1)

    await act(() => resizeWindow(951, 669))
    expect(result.current).toBe(2)

    await act(() => resizeWindow(466, 678))
    expect(result.current).toBe(1)
  })
})

describe("CardsWithMetaDataList", () => {
  const mounted = jest.fn()
  let setNames: (names: string[]) => void

  const Card = ({ name }: { name: string }) => {
    useEffect(() => mounted(name), [name])
    return <Text>{name}</Text>
  }

  const List = () => {
    const [names, setNamesState] = useState(["a", "b", "c"])
    setNames = setNamesState

    return (
      <CardsWithMetaDataList
        testID="list"
        data={names}
        keyExtractor={(name) => name}
        renderCard={(name) => <Card name={name} />}
      />
    )
  }

  beforeEach(() => {
    mounted.mockClear()
    resizeWindow(466, 678)
  })

  it("changes its columns without starting over", async () => {
    await render(<List />, { wrapper })
    expect(screen.getByTestId("list")).toHaveProp("numColumns", 1)

    await act(() => resizeWindow(951, 669))

    expect(screen.getByTestId("list")).toHaveProp("numColumns", 2)
    expect(mounted.mock.calls).toEqual([["a"], ["b"], ["c"]])
  })

  it("starts over when a new card comes first, not when more cards come at the end", async () => {
    await render(<List />, { wrapper })

    await act(() => setNames(["a", "b", "c", "d"]))
    expect(mounted.mock.calls).toEqual([["a"], ["b"], ["c"], ["d"]])

    mounted.mockClear()
    await act(() => setNames(["new", "a", "b", "c", "d"]))
    expect(mounted.mock.calls).toEqual([["new"], ["a"], ["b"], ["c"], ["d"]])
  })
})
