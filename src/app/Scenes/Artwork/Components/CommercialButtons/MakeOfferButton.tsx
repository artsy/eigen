import { ActionType } from "@artsy/cohesion"
import { Button, ButtonProps } from "@artsy/palette-mobile"
import { MakeOfferButtonOrderMutation } from "__generated__/MakeOfferButtonOrderMutation.graphql"
import { MakeOfferButton_artwork$data } from "__generated__/MakeOfferButton_artwork.graphql"
import { useAnalyticsContext } from "app/system/analytics/AnalyticsContext"
// eslint-disable-next-line no-restricted-imports
import { navigate } from "app/system/navigation/navigate"

import React, { useState } from "react"
import { Alert } from "react-native"
import { commitMutation, createFragmentContainer, graphql, RelayProp } from "react-relay"
import { useTracking } from "react-tracking"

interface PartnerOffer {
  internalID: string
  isActive: boolean | null | undefined
}
export interface MakeOfferButtonProps {
  artwork: MakeOfferButton_artwork$data
  relay: RelayProp
  // EditionSetID is passed down from the edition selected by the user
  editionSetID: string | null
  variant?: ButtonProps["variant"]
  buttonText?: string
  partnerOffer?: PartnerOffer
  disabled?: boolean
  // Called synchronously on press. Returning false cancels the press (e.g. another order is pending)
  onOrderStart?: () => boolean
  // Called once the press is over. `navigated` is true when the button opened the checkout
  onOrderEnd?: (options?: { navigated?: boolean }) => void
}

export const MakeOfferButton: React.FC<MakeOfferButtonProps> = (props) => {
  const [isCommittingCreateOfferOrderMutation, setIsCommittingCreateOfferOrderMutation] =
    useState(false)

  const tracking = useTracking()
  const analytics = useAnalyticsContext()

  const onMutationError = (error: unknown) => {
    Alert.alert(
      "Sorry, we couldn't process the request.",
      "Please try again or contact orders@artsy.net for help.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Retry",
          onPress: () => {
            handleCreateOfferOrder()
          },
        },
      ]
    )
    console.log("src/app/Scenes/Artwork/Components/MakeOfferButton.tsx", error)
  }

  const handleCreateOfferOrder = () => {
    const { relay, artwork, editionSetID, partnerOffer } = props
    const { internalID } = artwork

    if (isCommittingCreateOfferOrderMutation) {
      return
    }

    if (props.onOrderStart && !props.onOrderStart()) {
      return
    }

    tracking.trackEvent({
      action: ActionType.tappedMakeOffer,
      context_module: analytics.contextModule,
      context_owner_type: analytics.contextScreenOwnerType,
      context_owner_id: analytics.contextScreenOwnerId,
      context_owner_slug: analytics.contextScreenOwnerSlug,
    })

    setIsCommittingCreateOfferOrderMutation(true)

    if (relay && relay.environment) {
      commitMutation<MakeOfferButtonOrderMutation>(relay.environment, {
        mutation: graphql`
          mutation MakeOfferButtonOrderMutation($input: CommerceCreateOfferOrderWithArtworkInput!) {
            commerceCreateOfferOrderWithArtwork(input: $input) {
              orderOrError {
                __typename
                ... on CommerceOrderWithMutationSuccess {
                  order {
                    internalID
                    mode
                  }
                }
                ... on CommerceOrderWithMutationFailure {
                  error {
                    type
                    code
                    data
                  }
                }
              }
            }
          }
        `,
        variables: {
          input: {
            artworkId: internalID,
            editionSetId: editionSetID,
            partnerOfferId: partnerOffer?.isActive ? partnerOffer.internalID : null,
          },
        },
        onCompleted: (data) => {
          setIsCommittingCreateOfferOrderMutation(false)

          const {
            // @ts-expect-error STRICTNESS_MIGRATION --- 🚨 Unsafe legacy code 🚨 Please delete this and fix any type errors if you have time 🙏
            commerceCreateOfferOrderWithArtwork: { orderOrError },
          } = data
          if (orderOrError.__typename === "CommerceOrderWithMutationSuccess") {
            props.onOrderEnd?.({ navigated: true })
            navigate(`/orders/${orderOrError.order.internalID}`, {
              passProps: { orderID: orderOrError.order.internalID, title: "Make Offer" },
            })
            return
          }

          // Release the lock before the alert, so Retry can start a new order
          props.onOrderEnd?.()
          if (orderOrError.__typename === "CommerceOrderWithMutationFailure") {
            onMutationError(orderOrError.error)
          }
        },
        onError: (error) => {
          setIsCommittingCreateOfferOrderMutation(false)
          props.onOrderEnd?.()
          onMutationError(error)
        },
      })
    }
  }

  return (
    <Button
      onPress={handleCreateOfferOrder}
      loading={isCommittingCreateOfferOrderMutation}
      disabled={props.disabled}
      size="large"
      block
      width={100}
      variant={props.variant}
      haptic
    >
      {props.buttonText || "Make an Offer"}
    </Button>
  )
}

export const MakeOfferButtonFragmentContainer = createFragmentContainer(MakeOfferButton, {
  artwork: graphql`
    fragment MakeOfferButton_artwork on Artwork {
      internalID
    }
  `,
})
