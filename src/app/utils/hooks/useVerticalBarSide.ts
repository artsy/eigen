import { LegacyNativeModules } from "app/NativeModules/LegacyNativeModules"
import { useEffect, useState } from "react"
import { NativeEventEmitter } from "react-native"

type VerticalBarSide = "left" | "right" | null

const verticalBarEmitter = new NativeEventEmitter<{
  verticalBarSideChange: [{ side: VerticalBarSide }]
}>(LegacyNativeModules.ARTVerticalBarModule)

/**
 * The side of the window that the system puts its own bars at, or null when it puts them at the
 * top and bottom. This can change while the app is open.
 *
 * Only for `TabBarSideProvider`: just the first listener gets the current side, right after it's added.
 */
export const useVerticalBarSide = () => {
  const [side, setSide] = useState<VerticalBarSide>(null)

  useEffect(() => {
    const subscription = verticalBarEmitter.addListener("verticalBarSideChange", (event) => {
      setSide(event.side)
    })

    return () => subscription.remove()
  }, [])

  return side
}
