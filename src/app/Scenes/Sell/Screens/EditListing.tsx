import { Flex, Separator, Text } from "@artsy/palette-mobile"
import { EditListingQuery } from "__generated__/EditListingQuery.graphql"
import { useToast } from "app/Components/Toast/toastHook"
import { SellConditionSection } from "app/Scenes/Sell/Components/SellConditionSection"
import { SellContactFields } from "app/Scenes/Sell/Components/SellContactFields"
import { SellFormLayout } from "app/Scenes/Sell/Components/SellFormLayout"
import { SellLocationFields } from "app/Scenes/Sell/Components/SellLocationFields"
import { SellPriceSection } from "app/Scenes/Sell/Components/SellPriceSection"
import { SellShippingQuestions } from "app/Scenes/Sell/Components/SellShippingQuestions"
import { SellStepIntro } from "app/Scenes/Sell/Components/SellStepIntro"
import { SellUploadProgress } from "app/Scenes/Sell/Components/SellUploadProgress"
import { SellWorkCard } from "app/Scenes/Sell/Components/SellWorkCard"
import { SellConditionStore, toSavedPhotoIDs } from "app/Scenes/Sell/State/SellConditionStore"
import { SellFlowStore } from "app/Scenes/Sell/State/SellFlowStore"
import { SellLocationStore } from "app/Scenes/Sell/State/SellLocationStore"
import { sellConditionSchema } from "app/Scenes/Sell/State/sellConditionSchema"
import {
  sellAuctionLocationSchema,
  sellMarketplaceShippingSchema,
} from "app/Scenes/Sell/State/sellLocationSchema"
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
import { graphql, useLazyLoadQuery } from "react-relay"

const SAVED_MESSAGE = "Your listing has been updated."

type Me = NonNullable<EditListingQuery["response"]["me"]>
type Artwork = NonNullable<NonNullable<Me["resaleSubmission"]>["submittedArtwork"]>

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
    const { me } = useLazyLoadQuery<EditListingQuery>(editListingQuery, { resaleSubmissionID })
    const { resaleSubmission: submission } = me ?? {}
    const resaleSubmission = submission && toResaleSubmission(submission)
    const artwork = submission?.submittedArtwork

    if (!me || !isResaleSubmissionSellable(resaleSubmission) || !artwork) {
      return <EditListingError />
    }

    const savedPhotos = toSavedConditionPhotos(submission)
    const saved = toSavedConditionAnswers(submission)

    return (
      <SellConditionStore.Provider
        runtimeModel={{
          ...saved,
          saved,
          photos: savedPhotos,
          savedPhotoIDs: toSavedPhotoIDs(savedPhotos),
        }}
      >
        <SellLocationStore.Provider runtimeModel={toSavedShippingAnswers(submission)}>
          <EditListingForm artwork={artwork} me={me} resaleSubmission={resaleSubmission} />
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
}> = ({ artwork, me, resaleSubmission }) => {
  const toast = useToast()
  const conditionAnswers = SellConditionStore.useStoreState((state) => state)
  const locationAnswers = SellLocationStore.useStoreState((state) => state)
  const { restoreSavedPhotos } = SellConditionStore.useStoreActions((actions) => actions)
  const conditionStore = SellConditionStore.useStore()
  const { save, saving, uploadProgress } = useSaveResaleSubmission({
    onSaved: () => {
      toast.show(SAVED_MESSAGE, "bottom")
      dismissModal()
    },
    onPhotosReloaded: restoreSavedPhotos,
  })

  const channelKind = resaleSubmission.channel
  const isMarketplace = channelKind === "MARKETPLACE"
  const locationSchema = isMarketplace ? sellMarketplaceShippingSchema : sellAuctionLocationSchema
  const canSave =
    sellConditionSchema(channelKind).isValidSync(conditionAnswers) &&
    locationSchema.isValidSync(locationAnswers)

  const saveChanges = () => {
    const { rating, askingPrice } = conditionAnswers
    const { address, packaging, packer, courierHandoff } = locationAnswers

    save(
      {
        id: resaleSubmission.internalID,
        condition: rating,
        notes: conditionAnswers.notes.trim(),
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

      <SellStepIntro stepName="Condition" channelKind={channelKind} px={2} />
      <SellConditionSection photosDisabled={saving} />
      {!!isMarketplace && (
        <Flex px={2} pt={4}>
          <SellPriceSection
            artistNames={artwork.artistNames}
            recommendedPriceRange={resaleSubmission.recommendedPriceRange}
          />
        </Flex>
      )}

      <Separator my={4} />

      <SellStepIntro stepName="LocationAndContact" channelKind={channelKind} px={2} />
      <Flex px={2} pb={4} gap={2}>
        <Text variant="md">{isMarketplace ? "Shipping" : "Location"}</Text>
        <SellLocationFields me={me} />
      </Flex>
      {!!isMarketplace && <SellShippingQuestions />}
      <Flex px={2} pt={4}>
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
          artistNames
          ...SellWorkCard_artwork
        }
      }
    }
  }
`
