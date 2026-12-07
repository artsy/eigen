import { renderHook } from "@testing-library/react-native"
import { __globalStoreTestUtils__, GlobalStore } from "app/store/GlobalStore"
import {
  isLastSavedListExpired,
  LAST_SAVED_LIST_TTL,
  useExpireLastSavedListOnForeground,
} from "app/store/LastSavedListModel"
import useAppState from "app/utils/useAppState"

jest.mock("app/utils/useAppState")

const mockUseAppState = useAppState as jest.Mock

const list = { internalID: "list-123", name: "My List", default: false }

const getStoredList = () => __globalStoreTestUtils__?.getCurrentState().lastSavedList.lastSavedList

describe("LastSavedListModel", () => {
  const NOW = 1_700_000_000_000

  beforeEach(() => {
    jest.spyOn(Date, "now").mockReturnValue(NOW)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it("defaults to null", () => {
    expect(getStoredList()).toBeNull()
  })

  it("stores the last saved list and stamps savedAt", () => {
    GlobalStore.actions.lastSavedList.setLastSavedList(list)

    expect(getStoredList()).toEqual({ ...list, savedAt: NOW })
  })

  it("can be cleared", () => {
    GlobalStore.actions.lastSavedList.setLastSavedList(list)
    GlobalStore.actions.lastSavedList.setLastSavedList(null)

    expect(getStoredList()).toBeNull()
  })

  describe("forgetListIfMatches", () => {
    it("clears the list when the ID matches", () => {
      GlobalStore.actions.lastSavedList.setLastSavedList(list)
      GlobalStore.actions.lastSavedList.forgetListIfMatches("list-123")

      expect(getStoredList()).toBeNull()
    })

    it("leaves the list untouched when the ID does not match", () => {
      GlobalStore.actions.lastSavedList.setLastSavedList(list)
      GlobalStore.actions.lastSavedList.forgetListIfMatches("another-list")

      expect(getStoredList()).toEqual({ ...list, savedAt: NOW })
    })
  })

  describe("renameListIfMatches", () => {
    it("renames the list when the ID matches and preserves savedAt", () => {
      GlobalStore.actions.lastSavedList.setLastSavedList(list)
      GlobalStore.actions.lastSavedList.renameListIfMatches({
        internalID: "list-123",
        name: "Renamed",
      })

      expect(getStoredList()).toEqual({ ...list, name: "Renamed", savedAt: NOW })
    })

    it("leaves the name untouched when the ID does not match", () => {
      GlobalStore.actions.lastSavedList.setLastSavedList(list)
      GlobalStore.actions.lastSavedList.renameListIfMatches({
        internalID: "another-list",
        name: "Renamed",
      })

      expect(getStoredList()).toEqual({ ...list, savedAt: NOW })
    })
  })

  describe("forgetIfExpired", () => {
    it("clears the list once it is older than the TTL", () => {
      GlobalStore.actions.lastSavedList.setLastSavedList(list)

      jest.spyOn(Date, "now").mockReturnValue(NOW + LAST_SAVED_LIST_TTL + 1)
      GlobalStore.actions.lastSavedList.forgetIfExpired()

      expect(getStoredList()).toBeNull()
    })

    it("keeps the list while it is within the TTL", () => {
      GlobalStore.actions.lastSavedList.setLastSavedList(list)

      jest.spyOn(Date, "now").mockReturnValue(NOW + LAST_SAVED_LIST_TTL - 1)
      GlobalStore.actions.lastSavedList.forgetIfExpired()

      expect(getStoredList()).toEqual({ ...list, savedAt: NOW })
    })
  })

  it("is cleared on sign out", async () => {
    GlobalStore.actions.lastSavedList.setLastSavedList(list)

    await GlobalStore.actions.auth.signOut()

    expect(getStoredList()).toBeNull()
  })

  describe("isLastSavedListExpired", () => {
    it("is expired when null", () => {
      expect(isLastSavedListExpired(null)).toBe(true)
    })

    it("is expired when savedAt is missing", () => {
      expect(isLastSavedListExpired({ ...list, savedAt: undefined as any })).toBe(true)
    })

    it("is expired when savedAt is 0", () => {
      expect(isLastSavedListExpired({ ...list, savedAt: 0 })).toBe(true)
    })

    it("is expired when savedAt is in the future (clock ran ahead)", () => {
      expect(isLastSavedListExpired({ ...list, savedAt: NOW + 10_000 })).toBe(true)
    })

    it("is not expired within the TTL", () => {
      expect(isLastSavedListExpired({ ...list, savedAt: NOW - LAST_SAVED_LIST_TTL + 1 })).toBe(
        false
      )
    })

    it("is expired past the TTL", () => {
      expect(isLastSavedListExpired({ ...list, savedAt: NOW - LAST_SAVED_LIST_TTL - 1 })).toBe(true)
    })
  })

  describe("useExpireLastSavedListOnForeground", () => {
    beforeEach(() => {
      mockUseAppState.mockClear()
    })

    const foreground = () => {
      mockUseAppState.mock.lastCall?.[0].onForeground()
    }

    it("drops an expired list when the app returns to the foreground", async () => {
      GlobalStore.actions.lastSavedList.setLastSavedList(list)
      await renderHook(() => useExpireLastSavedListOnForeground())

      jest.spyOn(Date, "now").mockReturnValue(NOW + LAST_SAVED_LIST_TTL + 1)
      foreground()

      expect(getStoredList()).toBeNull()
    })

    it("keeps a fresh list when the app returns to the foreground", async () => {
      GlobalStore.actions.lastSavedList.setLastSavedList(list)
      await renderHook(() => useExpireLastSavedListOnForeground())

      foreground()

      expect(getStoredList()).toEqual({ ...list, savedAt: NOW })
    })
  })
})
