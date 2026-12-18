import { useExperimentVariant } from "app/system/flags/hooks/useExperimentVariant"
import { ContextProps } from "app/system/flags/reporter"
import { useEnableArtAssistant } from "app/utils/hooks/useEnableArtAssistant"

export function useEnableAskArtAssistantFloatingButton() {
  const enableArtAssistant = useEnableArtAssistant()
  const { variant, trackExperiment } = useExperimentVariant("onyx_art-assistant-search-chip")

  const enableAskArtAssistantFloatingButton =
    enableArtAssistant && variant.enabled && variant.name === "experiment"

  // Only users who can use Art Assistant take part in the test
  const trackAskArtAssistantExperiment = (contextProps: ContextProps) => {
    if (enableArtAssistant) {
      trackExperiment(contextProps)
    }
  }

  return {
    enableAskArtAssistantFloatingButton,
    trackExperiment: trackAskArtAssistantExperiment,
  }
}
