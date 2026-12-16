import { Flex, Text } from "@artsy/palette-mobile"
import { LocationAndContactQuery } from "__generated__/LocationAndContactQuery.graphql"
import { SellContactFields } from "app/Scenes/Sell/Components/SellContactFields"
import { SellFormLayout } from "app/Scenes/Sell/Components/SellFormLayout"
import { SellListingCard } from "app/Scenes/Sell/Components/SellListingCard"
import { SellLocationFields } from "app/Scenes/Sell/Components/SellLocationFields"
import { SellShippingQuestions } from "app/Scenes/Sell/Components/SellShippingQuestions"
import { SellStepIntro } from "app/Scenes/Sell/Components/SellStepIntro"
import { SellSubmittedBottomSheet } from "app/Scenes/Sell/Components/SellSubmittedBottomSheet"
import { SellWorkCard } from "app/Scenes/Sell/Components/SellWorkCard"
import { SellFlowStore } from "app/Scenes/Sell/State/SellFlowStore"
import { SellLocationStore, SellLocationStoreModel } from "app/Scenes/Sell/State/SellLocationStore"
import {
  sellAuctionLocationSchema,
  sellMarketplaceShippingSchema,
} from "app/Scenes/Sell/State/sellLocationSchema"
import { useSaveResaleSubmission } from "app/Scenes/Sell/hooks/useUpdateResaleSubmission"
import {
  ResaleSubmissionWithChannel,
  isResaleSubmissionSellable,
  toResaleSubmission,
} from "app/Scenes/Sell/utils/resaleSubmission"
import { toSavedShippingAnswers } from "app/Scenes/Sell/utils/savedAnswers"
// eslint-disable-next-line no-restricted-imports
import { dismissModal, navigate } from "app/system/navigation/navigate"
import { SpinnerFallback, withSuspense } from "app/utils/hooks/withSuspense"
import { useState } from "react"
import { graphql, useLazyLoadQuery } from "react-relay"

type Artwork = NonNullable<
  NonNullable<
    NonNullable<LocationAndContactQuery["response"]["me"]>["resaleSubmission"]
  >["submittedArtwork"]
>
type Me = NonNullable<LocationAndContactQuery["response"]["me"]>

export const LocationAndContact: React.FC = () => {
  const resaleSubmissionID = SellFlowStore.useStoreState((state) => state.activeResaleSubmissionID)

  if (!resaleSubmissionID) {
    return null
  }

  return <LocationAndContactContent resaleSubmissionID={resaleSubmissionID} />
}

const LocationAndContactContent: React.FC<{ resaleSubmissionID: string }> = withSuspense({
  Component: ({ resaleSubmissionID }) => {
    const { me } = useLazyLoadQuery<LocationAndContactQuery>(locationAndContactQuery, {
      resaleSubmissionID,
    })
    const [submitted, setSubmitted] = useState(false)
    const { resaleSubmission: submission } = me ?? {}
    const resaleSubmission = submission && toResaleSubmission(submission)
    const artwork = submission?.submittedArtwork

    if (!me || !isResaleSubmissionSellable(resaleSubmission) || !artwork) {
      return <LocationAndContactError />
    }

    const isAuction = resaleSubmission.channel === "AUCTION"

    return (
      // Starts from the saved answers, the phone number and address included
      <SellLocationStore.Provider runtimeModel={toSavedShippingAnswers(submission)}>
        {isAuction ? (
          <AuctionLocationForm
            artwork={artwork}
            me={me}
            resaleSubmission={resaleSubmission}
            onSubmit={() => setSubmitted(true)}
          />
        ) : (
          <MarketplaceShippingForm
            artwork={artwork}
            me={me}
            resaleSubmission={resaleSubmission}
            onSubmit={() => setSubmitted(true)}
          />
        )}

        {!!submitted && (
          <SubmittedConfirmation
            {...(isAuction ? auctionConfirmation(artwork) : marketplaceConfirmation(artwork))}
            artwork={artwork}
            resaleSubmission={submission}
            resaleSubmissionID={resaleSubmission.internalID}
            onDismiss={() => setSubmitted(false)}
          />
        )}
      </SellLocationStore.Provider>
    )
  },
  LoadingFallback: SpinnerFallback,
  ErrorFallback: () => <LocationAndContactError />,
})

const auctionConfirmation = ({ title }: Artwork) => ({
  title: "Submitted!",
  message: title
    ? `One of our specialists will review ${title} and reach out to you directly to discuss next steps.`
    : "One of our specialists will reach out to you directly to discuss next steps.",
  actionLabel: "View submission",
})

const marketplaceConfirmation = ({ artistNames, title }: Artwork) => ({
  title: "Your listing is live!",
  message:
    artistNames && title
      ? `${artistNames}’s ${title} has been submitted for sale.`
      : "Your work has been submitted for sale.",
  actionLabel: "View listing",
})

type Submission = NonNullable<
  NonNullable<LocationAndContactQuery["response"]["me"]>["resaleSubmission"]
>

/** Sits inside the store’s provider, since the listing card shows the picked address and phone number */
const SubmittedConfirmation: React.FC<{
  title: string
  message: string
  actionLabel: string
  artwork: Artwork
  resaleSubmission: Submission
  resaleSubmissionID: string
  onDismiss: () => void
}> = ({
  title,
  message,
  actionLabel,
  artwork,
  resaleSubmission,
  resaleSubmissionID,
  onDismiss,
}) => {
  const address = SellLocationStore.useStoreState((state) => state.address)
  const phoneNumber = SellLocationStore.useStoreState((state) => state.phoneNumber)
  const openedFromListingID = SellFlowStore.useStoreState((state) => state.openedFromListingID)

  const viewSubmission = () => {
    // The listing underneath refreshes when the Sell flow unmounts, so it needs no second copy
    if (openedFromListingID === resaleSubmissionID) {
      dismissModal()
      return
    }
    dismissModal(() => navigate(`/my-collection/resale-submissions/${resaleSubmissionID}`))
  }

  return (
    <SellSubmittedBottomSheet
      visible
      title={title}
      message={message}
      action={{
        label: actionLabel,
        onPress: viewSubmission,
      }}
      onDismiss={onDismiss}
    >
      <SellListingCard
        artwork={artwork}
        resaleSubmission={resaleSubmission}
        address={address}
        phoneNumber={phoneNumber}
      />
    </SellSubmittedBottomSheet>
  )
}

interface FormProps {
  artwork: Artwork
  me: Me
  resaleSubmission: ResaleSubmissionWithChannel
  onSubmit: () => void
}

/** Step 3’s address and phone number as the resale submission stores them */
const toContactAnswers = (answers: Pick<SellLocationStoreModel, "address" | "phoneNumber">) => ({
  userAddressID: answers.address?.internalID,
  phoneNumber: answers.phoneNumber.trim(),
})

const AuctionLocationForm: React.FC<FormProps> = ({ artwork, me, resaleSubmission, onSubmit }) => {
  const answers = SellLocationStore.useStoreState((state) => state)
  const { save, saving } = useSaveResaleSubmission({ onSaved: onSubmit })

  // Submitting the work for review waits on backend support
  const saveAndSubmit = () => {
    save({ id: resaleSubmission.internalID, ...toContactAnswers(answers) })
  }

  return (
    <SellFormLayout
      buttonLabel="Submit for review"
      buttonDisabled={!sellAuctionLocationSchema.isValidSync(answers)}
      buttonLoading={saving}
      onButtonPress={saveAndSubmit}
    >
      <SellStepIntro stepName="LocationAndContact" channelKind="AUCTION" px={2} />

      <Flex px={2} gap={4}>
        <SellWorkCard artwork={artwork} resaleSubmission={resaleSubmission} />

        <Flex gap={2}>
          <Text variant="md" weight="medium">
            Location
          </Text>
          <SellLocationFields me={me} channelKind="AUCTION" />
        </Flex>

        <SellContactFields />
      </Flex>
    </SellFormLayout>
  )
}

const MarketplaceShippingForm: React.FC<FormProps> = ({
  artwork,
  me,
  resaleSubmission,
  onSubmit,
}) => {
  const answers = SellLocationStore.useStoreState((state) => state)
  const { save, saving } = useSaveResaleSubmission({ onSaved: onSubmit })

  // Listing the work waits on backend support
  const saveAndSubmit = () => {
    const { packaging, packer, courierHandoff } =
      sellMarketplaceShippingSchema.validateSync(answers)
    save({
      id: resaleSubmission.internalID,
      ...toContactAnswers(answers),
      packaging,
      packer,
      courierHandoff,
    })
  }

  return (
    <SellFormLayout
      buttonLabel="List Artwork"
      buttonDisabled={!sellMarketplaceShippingSchema.isValidSync(answers)}
      buttonLoading={saving}
      onButtonPress={saveAndSubmit}
    >
      <SellStepIntro stepName="LocationAndContact" channelKind="MARKETPLACE" px={2} />

      <Flex px={2} pb={4} gap={4}>
        <SellWorkCard artwork={artwork} resaleSubmission={resaleSubmission} />

        <Flex gap={2}>
          <Text variant="md" weight="medium">
            Shipping
          </Text>
          <SellLocationFields me={me} />
        </Flex>
      </Flex>

      <SellShippingQuestions />

      <Flex px={2} pt={4}>
        <SellContactFields />
      </Flex>
    </SellFormLayout>
  )
}

const LocationAndContactError: React.FC = () => (
  <Flex px={2} pt={2}>
    <Text variant="sm" color="mono60">
      We couldn’t load this work.
    </Text>
  </Flex>
)

const locationAndContactQuery = graphql`
  query LocationAndContactQuery($resaleSubmissionID: String!) {
    me {
      ...SellLocationFields_me
      resaleSubmission(id: $resaleSubmissionID) {
        ...resaleSubmission_resaleSubmission
        ...SellListingCard_resaleSubmission
        ...savedAnswers_shippingStep
        submittedArtwork {
          internalID
          artistNames
          title
          ...SellWorkCard_artwork
          ...SellListingCard_artwork
        }
      }
    }
  }
`
