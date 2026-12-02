import { useRef, useState } from "react"

export type OrderButton = "offer" | "buy"

/**
 * Lets only one order button create an order at a time. Without this, tapping Make Offer and
 * Purchase in quick succession opens both checkout flows on top of each other.
 *
 * The ref is checked synchronously on press, so it also catches taps that land before the
 * `pendingOrderButton` state re-renders.
 */
export const useOrderLock = () => {
  const pendingOrderRef = useRef<OrderButton | null>(null)
  const [pendingOrderButton, setPendingOrderButton] = useState<OrderButton | null>(null)

  const startOrder = (button: OrderButton) => {
    if (pendingOrderRef.current) {
      return false
    }
    pendingOrderRef.current = button
    setPendingOrderButton(button)
    return true
  }

  const endOrder = (button: OrderButton) => {
    if (pendingOrderRef.current === button) {
      pendingOrderRef.current = null
      setPendingOrderButton(null)
    }
  }

  const orderButtonProps = (button: OrderButton) => ({
    disabled: !!pendingOrderButton && pendingOrderButton !== button,
    onOrderStart: () => startOrder(button),
    onOrderEnd: () => endOrder(button),
  })

  return { orderButtonProps }
}
