import { NavigationContext } from "@react-navigation/native"
import { useContext, useEffect, useRef, useState } from "react"

export type OrderButton = "offer" | "buy"

export interface OrderEndOptions {
  // The order was created and the button navigated away to the checkout
  navigated?: boolean
}

// The longest the lock is kept after a successful order. It covers the checkout opening, and
// releases the lock if the screen never regains focus, e.g. when the navigation didn't happen or
// the buttons aren't rendered inside a screen
export const ORDER_LOCK_RELEASE_FALLBACK_MS = 3000

/**
 * Lets only one order button create an order at a time. Without this, tapping Make Offer and
 * Purchase in quick succession opens both checkout flows on top of each other.
 *
 * The ref is checked synchronously on press, so it also catches taps that land before the
 * `pendingOrderButton` state re-renders.
 *
 * When an order succeeds, the lock is kept until the screen regains focus (the user comes back
 * from the checkout) or `ORDER_LOCK_RELEASE_FALLBACK_MS` pass, whichever comes first. Releasing it
 * straight away would let the other button create a second order while the checkout is still
 * opening.
 */
export const useOrderLock = () => {
  const navigation = useContext(NavigationContext)
  const pendingOrderRef = useRef<OrderButton | null>(null)
  const [pendingOrderButton, setPendingOrderButton] = useState<OrderButton | null>(null)
  const releaseCleanupRef = useRef<(() => void) | null>(null)

  const release = () => {
    releaseCleanupRef.current?.()
    releaseCleanupRef.current = null
    pendingOrderRef.current = null
    setPendingOrderButton(null)
  }

  useEffect(() => {
    return () => releaseCleanupRef.current?.()
  }, [])

  const startOrder = (button: OrderButton) => {
    if (pendingOrderRef.current) {
      return false
    }
    pendingOrderRef.current = button
    setPendingOrderButton(button)
    return true
  }

  const endOrder = (button: OrderButton, options?: OrderEndOptions) => {
    if (pendingOrderRef.current !== button) {
      return
    }

    if (!options?.navigated) {
      release()
      return
    }

    // Keep the lock until the user is back on this screen, or the fallback timeout passes
    releaseCleanupRef.current?.()
    const timeout = setTimeout(release, ORDER_LOCK_RELEASE_FALLBACK_MS)
    const unsubscribeFocus = navigation?.addListener("focus", release)
    releaseCleanupRef.current = () => {
      clearTimeout(timeout)
      unsubscribeFocus?.()
    }
  }

  const orderButtonProps = (button: OrderButton) => ({
    disabled: !!pendingOrderButton && pendingOrderButton !== button,
    onOrderStart: () => startOrder(button),
    onOrderEnd: (options?: OrderEndOptions) => endOrder(button, options),
  })

  return { orderButtonProps }
}
