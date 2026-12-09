import { renderHook } from "@testing-library/react-native"
import {
  HIDE_ON_SCROLL_THRESHOLD,
  SHOW_ON_SCROLL_THRESHOLD,
  useHideOnScroll,
} from "app/Components/GlobalSearchInput/useHideOnScroll"
import { NativeScrollEvent, NativeSyntheticEvent } from "react-native"

const LIST_HEIGHT = 500
const CONTENT_HEIGHT = 2000

const scrollEvent = (offset: number) =>
  ({
    nativeEvent: {
      contentOffset: { x: 0, y: offset },
      contentSize: { width: 0, height: CONTENT_HEIGHT },
      layoutMeasurement: { width: 0, height: LIST_HEIGHT },
    },
  }) as NativeSyntheticEvent<NativeScrollEvent>

describe("useHideOnScroll", () => {
  const setup = async () => {
    const { result } = await renderHook(() => useHideOnScroll())

    // Only a shared value changes, so there's no React update to wrap in act()
    const scrollTo = (...offsets: number[]) => {
      offsets.forEach((offset) => result.current.onScroll(scrollEvent(offset)))
    }

    return { result, scrollTo }
  }

  it("starts visible", async () => {
    const { result } = await setup()

    expect(result.current.isVisible.get()).toBe(true)
  })

  it("hides once the user scrolls down past the threshold", async () => {
    const { result, scrollTo } = await setup()

    scrollTo(10, HIDE_ON_SCROLL_THRESHOLD)
    expect(result.current.isVisible.get()).toBe(true)

    scrollTo(HIDE_ON_SCROLL_THRESHOLD + 10)
    expect(result.current.isVisible.get()).toBe(false)
  })

  it("comes back as soon as the user scrolls up a little", async () => {
    const { result, scrollTo } = await setup()

    scrollTo(300)
    expect(result.current.isVisible.get()).toBe(false)

    scrollTo(300 - SHOW_ON_SCROLL_THRESHOLD)
    expect(result.current.isVisible.get()).toBe(false)

    scrollTo(300 - SHOW_ON_SCROLL_THRESHOLD - 1)
    expect(result.current.isVisible.get()).toBe(true)
  })

  it("comes back at the top of the list", async () => {
    const { result, scrollTo } = await setup()

    scrollTo(300)
    scrollTo(0)

    expect(result.current.isVisible.get()).toBe(true)
  })

  it("ignores the bounce past the end of the list", async () => {
    const { result, scrollTo } = await setup()
    const maxOffset = CONTENT_HEIGHT - LIST_HEIGHT

    scrollTo(300, maxOffset + 100, maxOffset)

    expect(result.current.isVisible.get()).toBe(false)
  })

  it("doesn't hide while the list animates back to the top after a reset", async () => {
    const { result, scrollTo } = await setup()

    scrollTo(500)
    result.current.reset()

    scrollTo(490)
    expect(result.current.isVisible.get()).toBe(true)

    scrollTo(300, 0)
    expect(result.current.isVisible.get()).toBe(true)
  })

  it("shows again on reset", async () => {
    const { result, scrollTo } = await setup()

    scrollTo(300)
    result.current.reset()

    expect(result.current.isVisible.get()).toBe(true)
  })
})
