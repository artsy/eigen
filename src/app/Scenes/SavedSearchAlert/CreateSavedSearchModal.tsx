import { ActionType, ScreenOwnerType, ToggledSavedSearch } from "@artsy/cohesion"
import {
  SavedSearchEntity,
  SearchCriteriaAttributes,
} from "app/Components/ArtworkFilter/SavedSearch/types"
import { CreateSavedSearchAlert } from "app/Scenes/SavedSearchAlert/CreateSavedSearchAlert"
import {
  CreateSavedSearchAlertParams,
  SavedSearchAlertMutationResult,
} from "app/Scenes/SavedSearchAlert/SavedSearchAlertModel"
import { useEffect, useRef, useState } from "react"
import { Platform } from "react-native"
import { useTracking } from "react-tracking"

export interface CreateSavedSearchModalProps {
  attributes: SearchCriteriaAttributes
  closeModal: () => void
  currentArtworkID?: string
  entity: SavedSearchEntity
  onComplete?: () => void
  sizeMetric?: "cm" | "in" | undefined
  visible: boolean
}

export const CreateSavedSearchModal: React.FC<CreateSavedSearchModalProps> = (props) => {
  const { attributes, closeModal, currentArtworkID, entity, onComplete, sizeMetric, visible } =
    props
  const tracking = useTracking()

  // On iOS a RN Modal only finishes dismissing if it stays mounted until `onDismiss`. Unmounting it
  // straight away, while the modal that presented it (e.g. the artwork filter) is dismissed in the
  // same render, leaves an invisible native layer that swallows every touch on the screen below.
  // So keep it mounted until iOS confirms the dismissal, and only then close the presenting modal.
  // This relies on iOS firing Modal `onDismiss`, as ArtworkFilterNavigator already does. If an RN
  // upgrade stops firing it, the X leaves the filter open and the next open reuses the old stack.
  const [isPresented, setIsPresented] = useState(visible)
  const shouldCompleteOnDismiss = useRef(false)

  useEffect(() => {
    if (visible) {
      setIsPresented(true)
    } else if (Platform.OS !== "ios") {
      // onDismiss is iOS only
      setIsPresented(false)
    }
  }, [visible])

  const handleDismiss = () => {
    setIsPresented(false)

    if (shouldCompleteOnDismiss.current) {
      shouldCompleteOnDismiss.current = false
      onComplete?.() // close the filter modal stack (if coming from artist artwork grid)
    }
  }

  const handleComplete = (result: SavedSearchAlertMutationResult) => {
    const { owner } = entity

    if (!result.searchCriteriaID) {
      return
    }

    tracking.trackEvent(
      tracks.toggleSavedSearch(true, owner.type, owner.id, owner.slug, result.searchCriteriaID)
    )
  }

  const params: CreateSavedSearchAlertParams = {
    attributes,
    entity,
    currentArtworkID,
    onClosePress: () => {
      if (Platform.OS === "ios") {
        shouldCompleteOnDismiss.current = true
      } else {
        onComplete?.() // close the filter modal stack (if coming from artist artwork grid)
      }
      closeModal() // close the alert modal stack
    },
    onComplete: handleComplete,
    sizeMetric,
  }

  if (!visible && !isPresented) return null

  return <CreateSavedSearchAlert visible={visible} params={params} onDismiss={handleDismiss} />
}

export const tracks = {
  toggleSavedSearch: (
    enabled: boolean,
    ownerType: ScreenOwnerType,
    artistId: string,
    artistSlug: string,
    searchCriteriaId: string
  ): ToggledSavedSearch => ({
    action: ActionType.toggledSavedSearch,
    context_screen_owner_type: ownerType,
    context_screen_owner_id: artistId,
    context_screen_owner_slug: artistSlug,
    modified: enabled,
    original: !enabled,
    search_criteria_id: searchCriteriaId,
  }),
}
