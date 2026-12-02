import { act, renderHook } from "@testing-library/react-native"
import { useOrderLock } from "app/Scenes/Artwork/hooks/useOrderLock"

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
})
