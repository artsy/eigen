import { internal_navigationRef } from "app/Navigation/navigationRef"
import { isCurrentRouteModal } from "app/Navigation/utils/isCurrentRouteModal"

describe("isCurrentRouteModal", () => {
  const originalRef = internal_navigationRef.current

  const setRootState = (rootState: unknown, isReady = true) => {
    // @ts-expect-error only the methods the helper reads
    internal_navigationRef.current = { isReady: () => isReady, getRootState: () => rootState }
  }

  afterEach(() => {
    internal_navigationRef.current = originalRef
  })

  it("is true when the focused route is a modal screen", () => {
    setRootState({
      index: 1,
      routes: [{ name: "AuthenticatedRoutes" }, { name: "MyCollectionArtworkAdd" }],
    })

    expect(isCurrentRouteModal()).toBe(true)
  })

  it("is true when the focused route is nested inside a modal screen", () => {
    setRootState({
      index: 0,
      routes: [
        {
          name: "MyCollectionArtworkAdd",
          state: { index: 0, routes: [{ name: "ArtworkFormArtist" }] },
        },
      ],
    })

    expect(isCurrentRouteModal()).toBe(true)
  })

  it("is false when the focused route isn't a modal screen", () => {
    setRootState({
      index: 0,
      routes: [
        {
          name: "AuthenticatedRoutes",
          state: { index: 0, routes: [{ name: "Artwork" }] },
        },
      ],
    })

    expect(isCurrentRouteModal()).toBe(false)
  })

  it("ignores a modal screen that isn't focused", () => {
    setRootState({
      index: 0,
      routes: [{ name: "Artwork" }, { name: "MyCollectionArtworkAdd" }],
    })

    expect(isCurrentRouteModal()).toBe(false)
  })

  it("is false before navigation is ready", () => {
    setRootState({ index: 0, routes: [{ name: "MyCollectionArtworkAdd" }] }, false)

    expect(isCurrentRouteModal()).toBe(false)
  })

  it("is false without a navigation container", () => {
    internal_navigationRef.current = null

    expect(isCurrentRouteModal()).toBe(false)
  })
})
