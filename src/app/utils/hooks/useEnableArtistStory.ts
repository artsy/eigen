import { useExperimentVariant } from "app/system/flags/hooks/useExperimentVariant"
import { ContextProps } from "app/system/flags/reporter"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"

export function useEnableArtistStory() {
  const isReleased = useFeatureFlag("AREnableArtistStory")
  const { variant, trackExperiment } = useExperimentVariant("fireworksq4_artist-story")

  const enableArtistStory = isReleased && variant.enabled && variant.name === "experiment"

  // Users only take part in the test once the story is released
  const trackArtistStoryExperiment = (contextProps: ContextProps) => {
    if (isReleased) {
      trackExperiment(contextProps)
    }
  }

  return { enableArtistStory, trackExperiment: trackArtistStoryExperiment }
}
