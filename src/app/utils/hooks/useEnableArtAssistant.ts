import { useExperimentFlag } from "app/system/flags/hooks/useExperimentFlag"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { useIsAIContentEnabled } from "app/utils/hooks/useIsAIContentEnabled"

export function useEnableArtAssistant() {
  const isReleased = useFeatureFlag("AREnableArtAssistant")
  const isRolledOut = useExperimentFlag("onyx_art-assistant-app")
  const isAIContentEnabled = useIsAIContentEnabled()

  return isReleased && isRolledOut && isAIContentEnabled
}
