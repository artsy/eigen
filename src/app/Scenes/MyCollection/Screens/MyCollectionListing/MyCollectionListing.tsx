import { ChevronLeftIcon } from "@artsy/icons/native"
import { Button, Flex, Image, Screen, Spinner, Text, Touchable } from "@artsy/palette-mobile"
import { MyCollectionListingQuery } from "__generated__/MyCollectionListingQuery.graphql"
import {
  MyCollectionListing_resaleSubmission$data,
  MyCollectionListing_resaleSubmission$key,
  ResaleSubmissionCourierHandoff,
  ResaleSubmissionState,
} from "__generated__/MyCollectionListing_resaleSubmission.graphql"
import { LoadFailureView } from "app/Components/LoadFailureView"
import { SellArtworkPreview } from "app/Components/SellArtworkPreview/SellArtworkPreview"
import { useToast } from "app/Components/Toast/toastHook"
import { ICON_HIT_SLOP } from "app/Components/constants"
import { ListingStatus } from "app/Scenes/MyCollection/Components/ListingStatus"
import { ListingPhotoViewer } from "app/Scenes/MyCollection/Screens/MyCollectionListing/Components/ListingPhotoViewer"
import { ListingSubmissionRow } from "app/Scenes/MyCollection/Screens/MyCollectionListing/Components/ListingSubmissionRow"
import { MyCollectionListingRemoveBottomSheet } from "app/Scenes/MyCollection/Screens/MyCollectionListing/Components/MyCollectionListingRemoveBottomSheet"
import { useCancelResaleSubmission } from "app/Scenes/MyCollection/hooks/useCancelResaleSubmission"
// eslint-disable-next-line no-restricted-imports
import { goBack, navigate } from "app/system/navigation/navigate"
import { formatUSD, getListingPayout } from "app/utils/getListingPayout"
import { useDevToggle } from "app/utils/hooks/useDevToggle"
import { useFeatureFlag } from "app/utils/hooks/useFeatureFlag"
import { withSuspense } from "app/utils/hooks/withSuspense"
import {
  MY_COLLECTION_REFRESH_KEY,
  refreshMyCollection,
  useRefreshFetchKey,
} from "app/utils/refreshHelpers"
import { useEffect, useState } from "react"
import { graphql, useFragment, useLazyLoadQuery } from "react-relay"

const IMAGE_WIDTH = 58
const PHOTO_SIZE = 40
const REMOVE_ERROR = "We couldn’t remove this listing. Please try again."
const WITHDRAW_ERROR = "We couldn’t withdraw this submission. Please try again."
/** The title and message at the top. States without one show `statusMessage` instead. */
const HEADINGS: Partial<Record<ResaleSubmissionState, { title: string; message: string }>> = {
  AUCTION_REVIEW: {
    title: "In review with our auction specialists",
    message: "We’ll let you know if it’s selected for an upcoming sale.",
  },
  ACCEPTED: {
    title: "Finish your submission",
    message: "Add the remaining details to submit it.",
  },
  REJECTED: {
    title: "Not able to sell yet",
    message: "We can’t help with this work yet.",
  },
  CANCELED: {
    title: "Listing no longer available",
    message: "This work is no longer listed for sale.",
  },
  LISTED: {
    title: "Live on Artsy",
    message: "Buyers can buy at your asking price or make an offer.",
  },
}

const MARKETPLACE_ACCEPTED_HEADING = {
  title: "Finish your listing",
  message: "Add the remaining details to submit it.",
}

const NOT_IMPLEMENTED = "Not yet implemented"

/** States still moving through the sale, which have progress to show */
const IN_PROGRESS_STATES: ResaleSubmissionState[] = ["ACCEPTED", "AUCTION_REVIEW", "LISTED"]

/** A grey bordered box for notes that sit apart from the listing’s details */
const ListingCallout: React.FC<React.PropsWithChildren<{ testID?: string }>> = ({
  children,
  testID,
}) => (
  <Flex bg="mono10" borderWidth={1} borderColor="mono30" p={2} gap={0.5} testID={testID}>
    {children}
  </Flex>
)

type ResaleSubmission = MyCollectionListing_resaleSubmission$data

const SHIPPING_LABELS: Record<
  Exclude<ResaleSubmissionCourierHandoff, "%future added value">,
  string
> = {
  COURIER_PICKUP: "Artsy shipping · courier collection",
  SELLER_DROPOFF: "Artsy shipping · drop-off",
  NO_PREFERENCE: "Artsy shipping",
}

const ListingHeader: React.FC<{ onEdit?: () => void }> = ({ onEdit }) => (
  <Screen.Header
    leftElements={
      <Touchable
        accessibilityRole="button"
        accessibilityLabel="Back to Listings"
        hitSlop={ICON_HIT_SLOP}
        onPress={() => goBack()}
      >
        <Flex flexDirection="row" alignItems="center" gap={0.5}>
          <ChevronLeftIcon fill="mono100" />
          <Text variant="sm-display">Listings</Text>
        </Flex>
      </Touchable>
    }
    rightElements={
      !!onEdit && (
        <Touchable accessibilityRole="button" hitSlop={ICON_HIT_SLOP} onPress={onEdit}>
          <Text variant="sm-display" underline>
            Edit
          </Text>
        </Touchable>
      )
    }
  />
)

/** Keeps the country prefix and the last four digits, eg “+1 ••• ••• 4471” */
export const maskPhoneNumber = (phoneNumber: ResaleSubmission["phoneNumber"]) => {
  const digits = phoneNumber?.display?.replace(/\D/g, "") ?? ""

  if (digits.length < 4) {
    return null
  }

  const prefix = phoneNumber?.countryCode ? `+${phoneNumber.countryCode} ` : ""
  return `${prefix}••• ••• ${digits.slice(-4)}`
}

interface MyCollectionListingProps {
  resaleSubmission: MyCollectionListing_resaleSubmission$key
  /** The seller’s name, shown with their phone number */
  name?: string | null
}

export const MyCollectionListing: React.FC<MyCollectionListingProps> = ({
  resaleSubmission,
  name,
}) => {
  const data = useFragment(fragment, resaleSubmission)
  const {
    internalID,
    isCancelable,
    isEditable,
    missingRequirements,
    state,
    statusMessage,
    rejectionReasons,
    channel,
    priceListed,
    condition,
    conditionPhotos,
    courierHandoff,
    hasCertificateOfAuthenticity,
    phoneNumber,
    submittedArtwork,
    userAddress,
  } = data
  const toast = useToast()
  const cancelResaleSubmission = useCancelResaleSubmission()
  const [confirming, setConfirming] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [viewedPhotoUrl, setViewedPhotoUrl] = useState<string | null>(null)

  const inReview = state === "AUCTION_REVIEW"
  const isMarketplace = channel === "MARKETPLACE"
  // “Finish your submission” only fits while answers are missing; a complete one shows its status
  const heading =
    state === "ACCEPTED" && missingRequirements.length === 0
      ? undefined
      : state === "ACCEPTED" && isMarketplace
        ? MARKETPLACE_ACCEPTED_HEADING
        : HEADINGS[state]
  const showProgress = IN_PROGRESS_STATES.includes(state)
  const showRejectionReasons = useDevToggle("DTShowResaleRejectionReasons")
  const payout = priceListed?.major ? getListingPayout(priceListed.major) : null
  const photos = conditionPhotos.flatMap(({ internalID, url, largeUrl }) =>
    url ? [{ key: internalID ?? url, url, largeUrl: largeUrl ?? url }] : []
  )
  const maskedPhoneNumber = maskPhoneNumber(phoneNumber)
  const shipping =
    courierHandoff && courierHandoff !== "%future added value"
      ? SHIPPING_LABELS[courierHandoff]
      : null
  const location = formatAddress(userAddress)
  const certificate =
    hasCertificateOfAuthenticity == null ? null : hasCertificateOfAuthenticity ? "Yes" : "No"
  const hasSubmissionDetails =
    !!shipping || !!location || !!condition?.displayText || !!certificate || !!maskedPhoneNumber

  const openSellFlow = () =>
    navigate("/my-collection/sell", { passProps: { resaleSubmissionID: internalID } })
  const viewListing = () => toast.show(NOT_IMPLEMENTED, "bottom", { backgroundColor: "red100" })
  const openEditListing = () => navigate(`/my-collection/resale-submissions/${internalID}/edit`)
  const onEdit = isEditable && missingRequirements.length === 0 ? openEditListing : undefined

  const removeListing = () => {
    setRemoving(true)

    cancelResaleSubmission(internalID)
      .then(() => {
        refreshMyCollection()
        goBack()
      })
      .catch(() => {
        setConfirming(false)
        toast.show(isMarketplace ? REMOVE_ERROR : WITHDRAW_ERROR, "bottom", {
          backgroundColor: "red100",
        })
      })
      .finally(() => setRemoving(false))
  }

  return (
    <Screen>
      <ListingHeader onEdit={onEdit} />

      <Screen.Body>
        <Screen.ScrollView>
          <Flex gap={4} py={2}>
            <Flex gap={2}>
              {!!heading && (
                <Flex gap={0.5}>
                  <Text variant="lg-display">{heading.title}</Text>
                  <Text variant="sm" color="mono60">
                    {heading.message}
                  </Text>
                </Flex>
              )}

              <SellArtworkPreview
                imageURL={submittedArtwork?.image?.url}
                thumbnailSize={IMAGE_WIDTH}
                aspectRatio={submittedArtwork?.image?.aspectRatio}
                blurhash={submittedArtwork?.image?.blurhash}
                artistNames={submittedArtwork?.artistNames}
                title={submittedArtwork?.title}
                date={submittedArtwork?.date}
                status={!heading && <ListingStatus state={state} statusMessage={statusMessage} />}
                channel={channel}
              />

              {channel === "MARKETPLACE" && !!priceListed?.display && (
                <Flex bg="mono5" p={2} gap={0.5}>
                  <Text variant="xs" color="mono60">
                    Your asking price
                  </Text>
                  <Text variant="md" color="blue100">
                    {priceListed.display}
                  </Text>
                  {!!payout && (
                    <Text variant="xs" color="mono60">
                      You’ll receive {formatUSD(payout.payout)} after Artsy’s fee
                    </Text>
                  )}
                </Flex>
              )}
            </Flex>

            {!!showRejectionReasons && rejectionReasons.length > 0 && (
              <ListingCallout testID="rejection-reasons">
                <Text variant="xs" color="mono60">
                  Rejection reasons
                </Text>
                {rejectionReasons.map((reason) => (
                  <Text key={reason} variant="xs" color="devpurple">
                    {reason}
                  </Text>
                ))}
              </ListingCallout>
            )}

            {!!showProgress && (
              <Flex gap={1}>
                <Text variant="sm-display">Progress</Text>
                <ListingCallout>
                  <Text variant="xs" color="mono60">
                    {NOT_IMPLEMENTED}
                  </Text>
                </ListingCallout>
              </Flex>
            )}

            {!!hasSubmissionDetails && (
              <Flex gap={1}>
                <Text variant="sm-display">Your submission</Text>
                {!!inReview && (
                  <Text variant="xs" color="mono60">
                    You can’t make changes while your work is in review.
                  </Text>
                )}

                <Flex>
                  {!!shipping && <ListingSubmissionRow label="Shipping" value={shipping} />}

                  {channel !== "AUCTION" && !!location && (
                    <ListingSubmissionRow label="Location" value={location} />
                  )}

                  {!!condition?.displayText && (
                    <ListingSubmissionRow
                      label="Condition"
                      value={
                        photos.length > 0
                          ? `${condition.displayText} · ${photos.length} ${
                              photos.length === 1 ? "photo" : "photos"
                            }`
                          : condition.displayText
                      }
                    >
                      {photos.length > 0 && (
                        <Flex flexDirection="row" flexWrap="wrap" gap={0.5} mt={0.5}>
                          {photos.map((photo) => (
                            <Touchable
                              key={photo.key}
                              accessibilityRole="button"
                              accessibilityLabel="View photo"
                              onPress={() => setViewedPhotoUrl(photo.largeUrl)}
                            >
                              <Image src={photo.url} width={PHOTO_SIZE} height={PHOTO_SIZE} />
                            </Touchable>
                          ))}
                        </Flex>
                      )}
                    </ListingSubmissionRow>
                  )}

                  {!!certificate && (
                    <ListingSubmissionRow label="Certificate of authenticity" value={certificate} />
                  )}

                  {channel === "AUCTION" && !!location && (
                    <ListingSubmissionRow label="Location" value={location} />
                  )}

                  {!!maskedPhoneNumber && (
                    <ListingSubmissionRow
                      label="Contact"
                      value={[name, maskedPhoneNumber].filter(Boolean).join(" · ")}
                    />
                  )}
                </Flex>
              </Flex>
            )}

            <Flex gap={1}>
              {state === "ACCEPTED" && !!isEditable && missingRequirements.length > 0 && (
                <Button block haptic variant="fillSuccess" onPress={openSellFlow}>
                  {isMarketplace ? "Continue listing" : "Continue submission"}
                </Button>
              )}

              {state === "LISTED" && (
                <Button block haptic variant="fillSuccess" onPress={viewListing}>
                  View listing
                </Button>
              )}

              {!!isCancelable && (
                <Flex alignItems="center" py={0.5}>
                  <Touchable
                    accessibilityRole="button"
                    testID="remove-listing-button"
                    onPress={() => setConfirming(true)}
                  >
                    <Text variant="sm-display" underline>
                      {isMarketplace ? "Remove listing" : "Withdraw submission"}
                    </Text>
                  </Touchable>
                </Flex>
              )}
            </Flex>
          </Flex>
        </Screen.ScrollView>
      </Screen.Body>

      <ListingPhotoViewer url={viewedPhotoUrl} onClose={() => setViewedPhotoUrl(null)} />

      {!!isCancelable && (
        <MyCollectionListingRemoveBottomSheet
          visible={confirming}
          isMarketplace={isMarketplace}
          removing={removing}
          onConfirm={removeListing}
          onDismiss={() => setConfirming(false)}
        />
      )}
    </Screen>
  )
}

interface MyCollectionListingQueryRendererProps {
  resaleSubmissionID: string
}

interface MyCollectionListingBoundaryProps extends MyCollectionListingQueryRendererProps {
  retryKey: number
  onRetry: () => void
}

const MyCollectionListingBoundary = withSuspense<MyCollectionListingBoundaryProps>({
  Component: ({ resaleSubmissionID, retryKey, onRetry }) => {
    const enableSell = useFeatureFlag("AREnableSellMyCollectionArtwork")

    // Deep links reach this route without going through the flagged Listings tab
    useEffect(() => {
      if (!enableSell) {
        goBack()
      }
    }, [enableSell])

    if (!enableSell) {
      return null
    }

    return (
      <MyCollectionListingContent
        resaleSubmissionID={resaleSubmissionID}
        retryKey={retryKey}
        onRetry={onRetry}
      />
    )
  },
  LoadingFallback: () => (
    <Screen>
      <ListingHeader />
      <Flex flex={1} alignItems="center" justifyContent="center">
        <Spinner />
      </Flex>
    </Screen>
  ),
  ErrorFallback: (fallbackProps, { onRetry }) => (
    <MyCollectionListingLoadFailure
      error={fallbackProps.error}
      onRetry={() => {
        onRetry()
        fallbackProps.resetErrorBoundary()
      }}
    />
  ),
})

// Relay keeps a failed query in its cache, so a retry needs a new fetchKey to refetch.
export const MyCollectionListingQueryRenderer: React.FC<MyCollectionListingQueryRendererProps> = ({
  resaleSubmissionID,
}) => {
  const [retryKey, setRetryKey] = useState(0)

  return (
    <MyCollectionListingBoundary
      resaleSubmissionID={resaleSubmissionID}
      retryKey={retryKey}
      onRetry={() => setRetryKey((key) => key + 1)}
    />
  )
}

const MyCollectionListingContent: React.FC<MyCollectionListingBoundaryProps> = ({
  resaleSubmissionID,
  retryKey,
  onRetry,
}) => {
  const refreshKey = useRefreshFetchKey(MY_COLLECTION_REFRESH_KEY)

  const data = useLazyLoadQuery<MyCollectionListingQuery>(
    myCollectionListingQuery,
    { resaleSubmissionID },
    { fetchKey: `${retryKey}-${refreshKey}`, fetchPolicy: "store-and-network" }
  )

  if (!data.me?.resaleSubmission) {
    return <MyCollectionListingLoadFailure onRetry={onRetry} />
  }

  return <MyCollectionListing resaleSubmission={data.me.resaleSubmission} name={data.me.name} />
}

const MyCollectionListingLoadFailure: React.FC<{ error?: Error; onRetry: () => void }> = ({
  error,
  onRetry,
}) => <LoadFailureView onRetry={onRetry} showBackButton error={error} trackErrorBoundary={false} />

/** One line, as Figma shows it: “3611 Drive Way, Sag Harbor, NY 11963, US” */
const formatAddress = (
  address: MyCollectionListing_resaleSubmission$data["userAddress"]
): string | null => {
  if (!address) {
    return null
  }

  const { addressLine1, addressLine2, city, region, postalCode, country } = address
  const regionAndPostalCode = [region, postalCode].filter(Boolean).join(" ")

  return [addressLine1, addressLine2, city, regionAndPostalCode, country].filter(Boolean).join(", ")
}

const fragment = graphql`
  fragment MyCollectionListing_resaleSubmission on ResaleSubmission {
    internalID
    isCancelable
    isEditable
    missingRequirements
    state
    statusMessage
    rejectionReasons
    channel
    priceListed {
      display
      major
    }
    condition {
      displayText
    }
    conditionPhotos {
      internalID
      url(version: ["square", "medium"])
      largeUrl: url(version: ["larger", "large", "medium"])
    }
    courierHandoff
    hasCertificateOfAuthenticity
    phoneNumber {
      countryCode
      display(format: INTERNATIONAL)
    }
    submittedArtwork {
      artistNames
      title
      date
      image {
        url(version: ["medium", "small"])
        aspectRatio
        blurhash
      }
    }
    userAddress {
      addressLine1
      addressLine2
      city
      region
      postalCode
      country
    }
  }
`

const myCollectionListingQuery = graphql`
  query MyCollectionListingQuery($resaleSubmissionID: String!) @relay_test_operation {
    me {
      name
      resaleSubmission(id: $resaleSubmissionID) {
        ...MyCollectionListing_resaleSubmission
      }
    }
  }
`
