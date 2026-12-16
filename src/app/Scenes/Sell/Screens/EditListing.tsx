import { Flex, Text } from "@artsy/palette-mobile"
import { EditListingQuery } from "__generated__/EditListingQuery.graphql"
import { useToast } from "app/Components/Toast/toastHook"
import { SellCertificateQuestion } from "app/Scenes/Sell/Components/SellCertificateQuestion"
import { SellConditionSection } from "app/Scenes/Sell/Components/SellConditionSection"
import { SellContactFields } from "app/Scenes/Sell/Components/SellContactFields"
import { SellFormLayout } from "app/Scenes/Sell/Components/SellFormLayout"
import { SellLocationFields } from "app/Scenes/Sell/Components/SellLocationFields"
import { SellPriceSection } from "app/Scenes/Sell/Components/SellPriceSection"
import { SellShippingQuestions } from "app/Scenes/Sell/Components/SellShippingQuestions"
import { SellUploadProgress } from "app/Scenes/Sell/Components/SellUploadProgress"
import { SellWorkCard } from "app/Scenes/Sell/Components/SellWorkCard"
import { SellConditionStore, toSavedPhotoIDs } from "app/Scenes/Sell/State/SellConditionStore"
import { SellFlowStore } from "app/Scenes/Sell/State/SellFlowStore"
import { SellLocationStore } from "app/Scenes/Sell/State/SellLocationStore"
import { sellConditionSchema } from "app/Scenes/Sell/State/sellConditionSchema"
import { sellLocationSchema } from "app/Scenes/Sell/State/sellLocationSchema"
import { useSaveResaleSubmission } from "app/Scenes/Sell/hooks/useUpdateResaleSubmission"
import { toSavedConditionPhotos } from "app/Scenes/Sell/utils/conditionPhotos"
import {
  ResaleSubmissionWithChannel,
  isResaleSubmissionSellable,
  toResaleSubmission,
} from "app/Scenes/Sell/utils/resaleSubmission"
import { toSavedConditionAnswers, toSavedShippingAnswers } from "app/Scenes/Sell/utils/savedAnswers"
// eslint-disable-next-line no-restricted-imports
import { dismissModal } from "app/system/navigation/navigate"
import { SpinnerFallback, withSuspense } from "app/utils/hooks/withSuspense"
import { useEffect } from "react"
import { graphql, useLazyLoadQuery } from "react-relay"

const MARKETPLACE_SAVED_MESSAGE = "Your listing has been updated."
const AUCTION_SAVED_MESSAGE = "Your submission has been updated."

type Me = NonNullable<EditListingQuery["response"]["me"]>
type Artwork = NonNullable<NonNullable<Me["resaleSubmission"]>["submittedArtwork"]>
type SavedShippingAnswers = ReturnType<typeof toSavedShippingAnswers>

/** Steps 2 and 3 on one screen, for editing a listing that already has its answers */
export const EditListing: React.FC = () => {
  const resaleSubmissionID = SellFlowStore.useStoreState((state) => state.activeResaleSubmissionID)

  if (!resaleSubmissionID) {
    return null
  }

  return <EditListingContent resaleSubmissionID={resaleSubmissionID} />
}

const EditListingContent: React.FC<{ resaleSubmissionID: string }> = withSuspense({
  Component: ({ resaleSubmissionID }) => {
    // The form saves every answer at once, so it must start from what the server holds now
    const { me } = useLazyLoadQuery<EditListingQuery>(
      editListingQuery,
      { resaleSubmissionID },
      { fetchPolicy: "network-only" }
    )
    const { resaleSubmission: submission } = me ?? {}
    const resaleSubmission = submission && toResaleSubmission(submission)
    const artwork = submission?.submittedArtwork

    if (!me || !isResaleSubmissionSellable(resaleSubmission) || !artwork) {
      return <EditListingError />
    }

    const savedPhotos = toSavedConditionPhotos(submission)
    const saved = toSavedConditionAnswers(submission)
    const savedShipping = toSavedShippingAnswers(submission)

    return (
      <SellConditionStore.Provider
        runtimeModel={{
          ...saved,
          saved,
          photos: savedPhotos,
          savedPhotoIDs: toSavedPhotoIDs(savedPhotos),
        }}
      >
        <SellLocationStore.Provider runtimeModel={savedShipping}>
          <EditListingForm
            artwork={artwork}
            me={me}
            resaleSubmission={resaleSubmission}
            savedShipping={savedShipping}
          />
        </SellLocationStore.Provider>
      </SellConditionStore.Provider>
    )
  },
  LoadingFallback: SpinnerFallback,
  ErrorFallback: () => <EditListingError />,
})

const EditListingForm: React.FC<{
  artwork: Artwork
  me: Me
  resaleSubmission: ResaleSubmissionWithChannel
  savedShipping: SavedShippingAnswers
}> = ({ artwork, me, resaleSubmission, savedShipping }) => {
  const toast = useToast()
  const { setEditStatus, setEditChannel } = SellFlowStore.useStoreActions((actions) => actions)
  const conditionAnswers = SellConditionStore.useStoreState((state) => state)
  const locationAnswers = SellLocationStore.useStoreState((state) => state)
  const { restoreSavedPhotos } = SellConditionStore.useStoreActions((actions) => actions)
  const conditionStore = SellConditionStore.useStore()
  const { save, saving, uploadProgress } = useSaveResaleSubmission({
    onSaved: () => {
      toast.show(isMarketplace ? MARKETPLACE_SAVED_MESSAGE : AUCTION_SAVED_MESSAGE, "bottom")
      dismissModal()
    },
    onPhotosReloaded: restoreSavedPhotos,
  })

  const channelKind = resaleSubmission.channel
  const isMarketplace = channelKind === "MARKETPLACE"
  const hasChanges =
    conditionAnswers.hasAnswers ||
    locationAnswers.addressPicked ||
    locationAnswers.phoneNumber !== savedShipping.phoneNumber ||
    locationAnswers.packaging !== savedShipping.packaging ||
    locationAnswers.packer !== savedShipping.packer ||
    locationAnswers.courierHandoff !== savedShipping.courierHandoff
  const canSave =
    hasChanges &&
    sellConditionSchema(channelKind).isValidSync(conditionAnswers) &&
    sellLocationSchema(channelKind).isValidSync(locationAnswers)

  useEffect(() => {
    setEditChannel(channelKind)
  }, [channelKind, setEditChannel])

  useEffect(() => {
    setEditStatus({ saving, hasChanges })
  }, [saving, hasChanges, setEditStatus])

  const saveChanges = () => {
    const { rating, askingPrice, hasCertificate } = conditionAnswers
    const { address, phoneNumber, packaging, packer, courierHandoff } = locationAnswers

    save(
      {
        id: resaleSubmission.internalID,
        condition: rating,
        notes: conditionAnswers.notes.trim(),
        hasCertificateOfAuthenticity: hasCertificate,
        phoneNumber: phoneNumber.trim(),
        userAddressID: address?.internalID,
        ...(isMarketplace && { priceListed: askingPrice, packaging, packer, courierHandoff }),
      },
      conditionStore.getState
    )
  }

  return (
    <SellFormLayout
      buttonLabel="Save changes"
      buttonDisabled={!canSave}
      buttonLoading={saving}
      onButtonPress={saveChanges}
      footerContent={!!uploadProgress && <SellUploadProgress {...uploadProgress} />}
    >
      <Flex px={2} pt={1} pb={4}>
        <SellWorkCard artwork={artwork} resaleSubmission={resaleSubmission} />
      </Flex>

      <SellConditionSection photosDisabled={saving} />
      {!!isMarketplace && (
        <Flex px={2} pt={4}>
          <SellPriceSection
            artwork={artwork}
            recommendedPriceRange={resaleSubmission.recommendedPriceRange}
          />
        </Flex>
      )}
      <SellCertificateQuestion />

      <Flex px={2} pt={4} pb={4} gap={2}>
        <Text variant="md" weight="medium">
          {isMarketplace ? "Shipping" : "Location"}
        </Text>
        <SellLocationFields me={me} channelKind={channelKind} />
      </Flex>
      {!!isMarketplace && <SellShippingQuestions />}

      <Flex px={2} pt={isMarketplace ? 4 : 0}>
        <SellContactFields />
      </Flex>
    </SellFormLayout>
  )
}

const EditListingError: React.FC = () => (
  <Flex px={2} pt={2}>
    <Text variant="sm" color="mono60">
      We couldn’t load this work.
    </Text>
  </Flex>
)

const editListingQuery = graphql`
  query EditListingQuery($resaleSubmissionID: String!) {
    me {
      ...SellLocationFields_me
      resaleSubmission(id: $resaleSubmissionID) {
        ...resaleSubmission_resaleSubmission
        ...conditionPhotos_resaleSubmission
        ...savedAnswers_conditionStep
        ...savedAnswers_shippingStep
        submittedArtwork {
          internalID
          ...SellWorkCard_artwork
          ...SellPriceSection_artwork
        }
      }
    }
  }
`
