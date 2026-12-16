import { OwnerType } from "@artsy/cohesion"
import { renderHook } from "@testing-library/react-native"
import { useExperimentVariant } from "app/system/flags/hooks/useExperimentVariant"
import { useEnableArtAssistant } from "app/utils/hooks/useEnableArtAssistant"
import { useEnableAskArtAssistantFloatingButton } from "app/utils/hooks/useEnableAskArtAssistantFloatingButton"

jest.mock("app/system/flags/hooks/useExperimentVariant", () => ({
  useExperimentVariant: jest.fn(),
}))

jest.mock("app/utils/hooks/useEnableArtAssistant", () => ({
  useEnableArtAssistant: jest.fn(),
}))

const EXPERIMENT = { name: "experiment", enabled: true }
const CONTROL = { name: "control", enabled: true }
const DISABLED = { name: "disabled", enabled: false }

describe("useEnableAskArtAssistantFloatingButton", () => {
  const trackExperiment = jest.fn()

  const setup = (artAssistant: boolean, variant: { name: string; enabled: boolean }) => {
    jest.mocked(useEnableArtAssistant).mockReturnValue(artAssistant)
    jest.mocked(useExperimentVariant).mockReturnValue({ variant, trackExperiment })
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it.each([
    { artAssistant: false, variant: EXPERIMENT, expected: false },
    { artAssistant: true, variant: CONTROL, expected: false },
    { artAssistant: true, variant: DISABLED, expected: false },
    { artAssistant: true, variant: EXPERIMENT, expected: true },
  ])(
    "returns $expected when Art Assistant is $artAssistant and the variant is $variant.name",
    async ({ artAssistant, variant, expected }) => {
      setup(artAssistant, variant)

      const { result } = await renderHook(() => useEnableAskArtAssistantFloatingButton())

      expect(result.current.enableAskArtAssistantFloatingButton).toBe(expected)
      expect(useExperimentVariant).toHaveBeenCalledWith("onyx_art-assistant-search-chip")
    }
  )

  describe("trackExperiment", () => {
    const contextProps = { context_owner_type: OwnerType.search }

    it("tracks users who can use Art Assistant", async () => {
      setup(true, CONTROL)

      const { result } = await renderHook(() => useEnableAskArtAssistantFloatingButton())
      result.current.trackExperiment(contextProps)

      expect(trackExperiment).toHaveBeenCalledWith(contextProps)
    })

    it("doesn't track users who can't use Art Assistant", async () => {
      setup(false, CONTROL)

      const { result } = await renderHook(() => useEnableAskArtAssistantFloatingButton())
      result.current.trackExperiment(contextProps)

      expect(trackExperiment).not.toHaveBeenCalled()
    })
  })
})
