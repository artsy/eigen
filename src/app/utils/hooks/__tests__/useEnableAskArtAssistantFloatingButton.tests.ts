import { renderHook } from "@testing-library/react-native"
import { useExperimentFlag } from "app/system/flags/hooks/useExperimentFlag"
import { useEnableArtAssistant } from "app/utils/hooks/useEnableArtAssistant"
import { useEnableAskArtAssistantFloatingButton } from "app/utils/hooks/useEnableAskArtAssistantFloatingButton"

jest.mock("app/system/flags/hooks/useExperimentFlag", () => ({
  useExperimentFlag: jest.fn(),
}))

jest.mock("app/utils/hooks/useEnableArtAssistant", () => ({
  useEnableArtAssistant: jest.fn(),
}))

describe("useEnableAskArtAssistantFloatingButton", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it.each([
    { artAssistant: false, flag: false, expected: false },
    { artAssistant: false, flag: true, expected: false },
    { artAssistant: true, flag: false, expected: false },
    { artAssistant: true, flag: true, expected: true },
  ])(
    "returns $expected when Art Assistant is $artAssistant and the flag is $flag",
    async ({ artAssistant, flag, expected }) => {
      jest.mocked(useEnableArtAssistant).mockReturnValue(artAssistant)
      jest.mocked(useExperimentFlag).mockReturnValue(flag)

      const { result } = await renderHook(() => useEnableAskArtAssistantFloatingButton())

      expect(result.current).toBe(expected)
      expect(useExperimentFlag).toHaveBeenCalledWith("onyx_art-assistant-search-chip")
    }
  )
})
