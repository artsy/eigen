import { InputRef } from "@artsy/palette-mobile"
import { createContext, Ref, RefObject, useMemo, useRef } from "react"
import { NativeScrollEvent, NativeSyntheticEvent } from "react-native"

export const SearchContext = createContext<{
  inputRef: RefObject<InputRef | null>
  queryRef: Ref<string>
  /** Called as the user scrolls whichever results list is showing */
  onResultsScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
}>(null as any)

export function useSearchProviderValues(query: string) {
  const inputRef = useRef<InputRef>(null)
  const queryRef = useRef(query)
  queryRef.current = query

  return useMemo(() => ({ inputRef, queryRef }), [])
}
