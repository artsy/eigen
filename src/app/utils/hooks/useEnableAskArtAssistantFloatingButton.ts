import { useExperimentFlag } from "app/system/flags/hooks/useExperimentFlag"
import { useEnableArtAssistant } from "app/utils/hooks/useEnableArtAssistant"

export function useEnableAskArtAssistantFloatingButton() {
  const enableArtAssistant = useEnableArtAssistant()
  const isRolledOut = useExperimentFlag("onyx_art-assistant-search-chip")

  return enableArtAssistant && isRolledOut
}
