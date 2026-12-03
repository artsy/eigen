import { NavigationContext } from "@react-navigation/native"
import { act, renderHook } from "@testing-library/react-native"
import {
  ORDER_LOCK_RELEASE_FALLBACK_MS,
  useOrderLock,
} from "app/Scenes/Artwork/hooks/useOrderLock"
import { createElement } from "react"

const createNavigation = () => {
  const focusListeners: Array<() => void> = []
  const navigation = {
    addListener: jest.fn((event: string, listener: () => void) => {
      if (event === "focus") focusListeners.push(listener)
      return () => focusListeners.splice(focusListeners.indexOf(listener), 1)
    }),
  }
  const focus = () => [...focusListeners].forEach((listener) => listener())
  return { navigation, focus, focusListeners }
}

const renderWithNavigation = (navigation: object) =>
  renderHook(() => useOrderLock(), {
    wrapper: ({ children }) =>
      createElement(NavigationContext.Provider, { value: navigation as any }, children),
  })

describe("useOrderLock", () => {
  it("rejects a second press of the same button while its order is pending", async () => {
    const { result } = await renderHook(() => useOrderLock())
    const buy = result.current.orderButtonProps("buy")

    // Both presses land before a re-render, like a fast double tap
    let first = false
    let second = true
    await act(() => {
      first = buy.onOrderStart()
      second = buy.onOrderStart()
    })

    expect(first).toBe(true)
    expect(second).toBe(false)
  })

  it("rejects the other button and disables it while an order is pending", async () => {
    const { result } = await renderHook(() => useOrderLock())

    await act(() => {
      result.current.orderButtonProps("offer").onOrderStart()
    })

    expect(result.current.orderButtonProps("buy").disabled).toBe(true)
    expect(result.current.orderButtonProps("offer").disabled).toBe(false)
    expect(result.current.orderButtonProps("buy").onOrderStart()).toBe(false)
  })

  it("lets either button start an order once the pending one ends", async () => {
    const { result } = await renderHook(() => useOrderLock())

    await act(() => {
      result.current.orderButtonProps("offer").onOrderStart()
    })
    await act(() => {
      result.current.orderButtonProps("offer").onOrderEnd()
    })

    expect(result.current.orderButtonProps("buy").disabled).toBe(false)
    let started = false
    await act(() => {
      started = result.current.orderButtonProps("buy").onOrderStart()
    })
    expect(started).toBe(true)
  })

  it("ignores onOrderEnd from a button that doesn't hold the lock", async () => {
    const { result } = await renderHook(() => useOrderLock())

    await act(() => {
      result.current.orderButtonProps("offer").onOrderStart()
    })
    await act(() => {
      result.current.orderButtonProps("buy").onOrderEnd()
    })

    expect(result.current.orderButtonProps("buy").disabled).toBe(true)
  })

  describe("after an order navigates to the checkout", () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it("keeps the other button locked until the screen regains focus", async () => {
      const { navigation, focus, focusListeners } = createNavigation()
      const { result } = await renderWithNavigation(navigation)

      await act(() => {
        result.current.orderButtonProps("offer").onOrderStart()
      })
      await act(() => {
        result.current.orderButtonProps("offer").onOrderEnd({ navigated: true })
      })

      // The checkout is opening: neither button can start another order
      expect(result.current.orderButtonProps("buy").disabled).toBe(true)
      expect(result.current.orderButtonProps("buy").onOrderStart()).toBe(false)
      expect(result.current.orderButtonProps("offer").onOrderStart()).toBe(false)

      // The user comes back from the checkout
      await act(() => focus())

      expect(focusListeners).toHaveLength(0)
      expect(result.current.orderButtonProps("buy").disabled).toBe(false)
      let started = false
      await act(() => {
        started = result.current.orderButtonProps("buy").onOrderStart()
      })
      expect(started).toBe(true)
    })

    it("releases the lock after a fallback timeout if the screen never regains focus", async () => {
      const { navigation, focusListeners } = createNavigation()
      const { result } = await renderWithNavigation(navigation)

      await act(() => {
        result.current.orderButtonProps("buy").onOrderStart()
      })
      await act(() => {
        result.current.orderButtonProps("buy").onOrderEnd({ navigated: true })
      })
      expect(result.current.orderButtonProps("offer").disabled).toBe(true)

      await act(() => jest.advanceTimersByTime(ORDER_LOCK_RELEASE_FALLBACK_MS))

      expect(focusListeners).toHaveLength(0)
      expect(result.current.orderButtonProps("offer").disabled).toBe(false)
    })

    it("releases the lock after the fallback timeout when rendered outside a screen", async () => {
      const { result } = await renderHook(() => useOrderLock())

      await act(() => {
        result.current.orderButtonProps("buy").onOrderStart()
      })
      await act(() => {
        result.current.orderButtonProps("buy").onOrderEnd({ navigated: true })
      })
      expect(result.current.orderButtonProps("offer").disabled).toBe(true)

      await act(() => jest.advanceTimersByTime(ORDER_LOCK_RELEASE_FALLBACK_MS))

      expect(result.current.orderButtonProps("offer").disabled).toBe(false)
    })

    it("stops listening for focus when unmounted", async () => {
      const { navigation, focusListeners } = createNavigation()
      const { result, unmount } = await renderWithNavigation(navigation)

      await act(() => {
        result.current.orderButtonProps("offer").onOrderStart()
      })
      await act(() => {
        result.current.orderButtonProps("offer").onOrderEnd({ navigated: true })
      })
      expect(focusListeners).toHaveLength(1)

      await unmount()

      expect(focusListeners).toHaveLength(0)
    })
  })
})
