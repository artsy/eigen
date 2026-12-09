import { Button, Flex, Image, Screen, Spinner, Text, Touchable } from "@artsy/palette-mobile"
import { MyCollectionListingQuery } from "__generated__/MyCollectionListingQuery.graphql"
import {
  MyCollectionListing_resaleSubmission$data,
  MyCollectionListing_resaleSubmission$key,
} from "__generated__/MyCollectionListing_resaleSubmission.graphql"
import { LoadFailureView } from "app/Components/LoadFailureView"
import { useToast } from "app/Components/Toast/toastHook"
import { ListingChannelChip } from "app/Scenes/MyCollection/Components/ListingChannelChip"
import {
  ListingProgress,
  ListingProgressStep,
} from "app/Scenes/MyCollection/Screens/MyCollectionListing/Components/ListingProgress"
import { ListingSubmissionRow } from "app/Scenes/MyCollection/Screens/MyCollectionListing/Components/ListingSubmissionRow"
import { MyCollectionListingRemoveBottomSheet } from "app/Scenes/MyCollection/Screens/MyCollectionListing/Components/MyCollectionListingRemoveBottomSheet"
import { useCancelResaleSubmission } from "app/Scenes/MyCollection/hooks/useCancelResaleSubmission"
// eslint-disable-next-line no-restricted-imports
import { goBack, navigate } from "app/system/navigation/navigate"
import { formatUSD, getListingPayout } from "app/utils/getListingPayout"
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

type ResaleSubmission = MyCollectionListing_resaleSubmission$data

const AUCTION_STEPS: ListingProgressStep[] = [
  { label: "Submitted" },
  { label: "Specialist review", note: "In progress" },
  { label: "Decision" },
  { label: "Auction" },
]

const MARKETPLACE_STEPS: ListingProgressStep[] = [
  { label: "Submitted" },
  { label: "Live on Artsy" },
  { label: "Sold" },
  { label: "Paid" },
]

const SHIPPING_LABELS: Record<string, string> = {
  COURIER_PICKUP: "Artsy shipping · courier collection",
  SELLER_DROPOFF: "Artsy shipping · drop-off",
  NO_PREFERENCE: "Artsy shipping",
}

/** The title and message at the top, which say where the listing is */
const getHeading = ({
  state,
  statusMessage,
}: Pick<ResaleSubmission, "state" | "statusMessage">) => {
  switch (state) {
    case "AUCTION_REVIEW":
      return {
        title: "In review with our auction specialists",
        message: "We’ll let you know if it’s selected for an upcoming sale, usually within 5 days.",
      }
    case "LISTED":
      return {
        title: "Live on Artsy",
        message: "Buyers can buy at your asking price or make an offer.",
      }
    default:
      return { title: statusMessage }
  }
}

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
    state,
    channel,
    priceListed,
    condition,
    conditionPhotos,
    courierHandoff,
    phoneNumber,
    submittedArtwork,
    userAddress,
  } = data
  const toast = useToast()
  const cancelResaleSubmission = useCancelResaleSubmission()
  const [confirming, setConfirming] = useState(false)
  const [removing, setRemoving] = useState(false)

  const inReview = state === "AUCTION_REVIEW"
  const heading = getHeading(data)
  const payout = priceListed?.major ? getListingPayout(priceListed.major) : null
  const photos = conditionPhotos.flatMap(({ internalID, url }) =>
    url ? [{ key: internalID ?? url, url }] : []
  )
  const maskedPhoneNumber = maskPhoneNumber(phoneNumber)
  const shipping = courierHandoff && SHIPPING_LABELS[courierHandoff]
  const location = formatAddress(userAddress)

  const openSellFlow = () =>
    navigate("/my-collection/sell", { passProps: { resaleSubmissionID: internalID } })
  // A work in review can’t change, whatever the API says
  const openEditListing = () => navigate(`/my-collection/resale-submissions/${internalID}/edit`)
  const onEdit = isEditable && !inReview ? openEditListing : undefined

  const removeListing = () => {
    setRemoving(true)

    cancelResaleSubmission(internalID)
      .then(() => {
        refreshMyCollection()
        goBack()
      })
      .catch(() => {
        setConfirming(false)
        toast.show(REMOVE_ERROR, "bottom", { backgroundColor: "red100" })
      })
      .finally(() => setRemoving(false))
  }

  return (
    <Screen>
      <Screen.Header onBack={goBack} />

      <Screen.Body>
        <Screen.ScrollView>
          <Flex gap={4} pb={2}>
            <Flex gap={2}>
              <Flex gap={0.5}>
                <Text variant="md">{heading.title}</Text>
                {!!heading.message && (
                  <Text variant="xs" color="mono60">
                    {heading.message}
                  </Text>
                )}
              </Flex>

              <Flex flexDirection="row" gap={1}>
                {submittedArtwork?.image?.url ? (
                  <Image
                    src={submittedArtwork.image.url}
                    width={IMAGE_WIDTH}
                    aspectRatio={submittedArtwork.image.aspectRatio}
                    blurhash={submittedArtwork.image.blurhash}
                  />
                ) : (
                  <Flex width={IMAGE_WIDTH} height={IMAGE_WIDTH} bg="mono10" />
                )}

                <Flex flex={1} gap={0.5}>
                  <ListingChannelChip channel={channel} />
                  <Text variant="sm-display" weight="medium">
                    {submittedArtwork?.artistNames}
                  </Text>
                  <Text variant="xs" color="mono60">
                    {submittedArtwork?.title}
                    {submittedArtwork?.date ? `, ${submittedArtwork.date}` : ""}
                  </Text>
                </Flex>
              </Flex>

              {channel === "MARKETPLACE" && !!priceListed?.display && (
                <Flex bg="mono5" p={2} gap={0.5}>
                  <Flex flexDirection="row" justifyContent="space-between">
                    <Text variant="xs" color="mono60">
                      Your asking price
                    </Text>
                    {!!onEdit && (
                      <Touchable accessibilityRole="button" onPress={onEdit}>
                        <Text variant="xs" underline>
                          Edit price
                        </Text>
                      </Touchable>
                    )}
                  </Flex>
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

            {!!inReview && <ListingProgress steps={AUCTION_STEPS} currentIndex={1} />}
            {state === "LISTED" && <ListingProgress steps={MARKETPLACE_STEPS} currentIndex={1} />}

            <Flex gap={1}>
              <Text variant="sm-display">Your submission</Text>
              {!!inReview && (
                <Text variant="xs" color="mono60">
                  You can’t make changes while your work is in review.
                </Text>
              )}

              <Flex>
                {!!shipping && (
                  <ListingSubmissionRow label="Shipping" value={shipping} onEdit={onEdit} />
                )}

                {channel !== "AUCTION" && !!location && (
                  <ListingSubmissionRow label="Location" value={location} onEdit={onEdit} />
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
                          <Image
                            key={photo.key}
                            src={photo.url}
                            width={PHOTO_SIZE}
                            height={PHOTO_SIZE}
                          />
                        ))}
                      </Flex>
                    )}
                  </ListingSubmissionRow>
                )}

                {channel === "AUCTION" && !priceListed?.display && (
                  <ListingSubmissionRow
                    label="Price"
                    value="Estimate pending. Your specialist will set this after review."
                  />
                )}

                {channel === "AUCTION" && !!location && (
                  <ListingSubmissionRow label="Location" value={location} onEdit={onEdit} />
                )}

                {!!maskedPhoneNumber && (
                  <ListingSubmissionRow
                    label="Contact"
                    value={[name, maskedPhoneNumber].filter(Boolean).join(" · ")}
                  />
                )}
              </Flex>
            </Flex>

            {state === "ACCEPTED" && !!isEditable && (
              <Button block haptic variant="fillSuccess" onPress={openSellFlow}>
                Continue listing
              </Button>
            )}

            {!!isCancelable && (
              <Flex alignItems={inReview ? "flex-start" : "center"}>
                <Touchable
                  accessibilityRole="button"
                  testID="remove-listing-button"
                  onPress={() => setConfirming(true)}
                >
                  <Text variant={inReview ? "xs" : "sm-display"} underline>
                    {inReview ? "Withdraw submission" : "Remove listing"}
                  </Text>
                </Touchable>
              </Flex>
            )}
          </Flex>
        </Screen.ScrollView>
      </Screen.Body>

      {!!isCancelable && (
        <MyCollectionListingRemoveBottomSheet
          action={inReview ? "withdraw" : "remove"}
          visible={confirming}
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
      <Screen.Header onBack={goBack} />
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
    state
    statusMessage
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
    }
    courierHandoff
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
