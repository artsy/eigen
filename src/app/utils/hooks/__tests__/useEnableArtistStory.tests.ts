import { OwnerType } from "@artsy/cohesion"
import { renderHook } from "@testing-library/react-native"
import { useExperimentVariant } from "app/system/flags/hooks/useExperimentVariant"
import { useEnableArtistStory } from "app/utils/hooks/useEnableArtistStory"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"

jest.mock("app/system/flags/hooks/useExperimentVariant", () => ({
  useExperimentVariant: jest.fn(),
}))

jest.mock("app/utils/hooks/useFeatureFlag", () => ({
  useFeatureFlag: jest.fn(),
}))

const EXPERIMENT = { name: "experiment", enabled: true }
const CONTROL = { name: "control", enabled: true }
const DISABLED = { name: "disabled", enabled: false }
// A Dev Menu override renames a disabled variant without enabling it
const OVERRIDDEN_DISABLED = { name: "experiment", enabled: false }

describe("useEnableArtistStory", () => {
  const trackExperiment = jest.fn()

  const setup = (echo: boolean, variant: { name: string; enabled: boolean }) => {
    jest.mocked(useFeatureFlag).mockReturnValue(echo)
    jest.mocked(useExperimentVariant).mockReturnValue({ variant, trackExperiment })
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it.each([
    { echo: false, variant: EXPERIMENT, expected: false },
    { echo: false, variant: CONTROL, expected: false },
    { echo: true, variant: CONTROL, expected: false },
    { echo: true, variant: DISABLED, expected: false },
    { echo: true, variant: OVERRIDDEN_DISABLED, expected: false },
    { echo: true, variant: EXPERIMENT, expected: true },
  ])(
    "returns $expected when Echo is $echo and the variant is $variant.name (enabled: $variant.enabled)",
    async ({ echo, variant, expected }) => {
      setup(echo, variant)

      const { result } = await renderHook(() => useEnableArtistStory())

      expect(result.current.enableArtistStory).toBe(expected)
      expect(useFeatureFlag).toHaveBeenCalledWith("AREnableArtistStory")
      expect(useExperimentVariant).toHaveBeenCalledWith("fireworksq4_artist-story")
    }
  )

  describe("trackExperiment", () => {
    const contextProps = { context_owner_type: OwnerType.artist }

    it("tracks when Echo is on", async () => {
      setup(true, CONTROL)

      const { result } = await renderHook(() => useEnableArtistStory())
      result.current.trackExperiment(contextProps)

      expect(trackExperiment).toHaveBeenCalledWith(contextProps)
    })

    it("doesn't track when Echo is off", async () => {
      setup(false, CONTROL)

      const { result } = await renderHook(() => useEnableArtistStory())
      result.current.trackExperiment(contextProps)

      expect(trackExperiment).not.toHaveBeenCalled()
    })
  })
})
