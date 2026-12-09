import {
  ActionType,
  ContextModule,
  OwnerType,
  ScreenOwnerType,
  TappedArtAssistant,
} from "@artsy/cohesion"

// TODO: Drop once cohesion's TappedArtAssistant type includes "chip"
type TappedArtAssistantWithChip = Omit<TappedArtAssistant, "type"> & {
  type: TappedArtAssistant["type"] | "chip"
}

export const tappedArtAssistant = ({
  contextModule,
  contextScreenOwnerType,
  type,
}: {
  contextModule: ContextModule
  contextScreenOwnerType: ScreenOwnerType
  type: TappedArtAssistantWithChip["type"]
}): TappedArtAssistantWithChip => ({
  action: ActionType.tappedArtAssistant,
  context_module: contextModule,
  context_screen_owner_type: contextScreenOwnerType,
  destination_screen_owner_type: OwnerType.artAssistant,
  type,
})
