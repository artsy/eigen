import {
  resaleSubmission_resaleSubmission$data,
  resaleSubmission_resaleSubmission$key,
} from "__generated__/resaleSubmission_resaleSubmission.graphql"
import { unsafe_getFeatureFlag } from "app/store/GlobalStore"
import { SUPPORTED_SELL_CHANNELS, SupportedSellChannel } from "app/utils/sellChannels"
import { graphql, readInlineData } from "react-relay"

/** What the flow keeps from a work’s resale submission */
export interface ResaleSubmission {
  internalID: string
  state: resaleSubmission_resaleSubmission$data["state"]
  channel: SupportedSellChannel | null
  /** The recommended price range, like “US$2,800–3,600”, or null without both ends */
  recommendedPriceRange: string | null
}

/** A submission whose channel the app can show */
export type ResaleSubmissionWithChannel = ResaleSubmission & { channel: SupportedSellChannel }

export const hasSupportedChannel = (
  resaleSubmission: ResaleSubmission
): resaleSubmission is ResaleSubmissionWithChannel => resaleSubmission.channel !== null

export const isResaleSubmissionSellable = (
  resaleSubmission: ResaleSubmission | null | undefined
): resaleSubmission is ResaleSubmissionWithChannel =>
  resaleSubmission?.state === "ACCEPTED" && hasSupportedChannel(resaleSubmission)

export const isSupportedSellChannel = (
  channel: string | null | undefined
): channel is SupportedSellChannel => {
  if (channel === "MARKETPLACE" && !unsafe_getFeatureFlag("AREnableSellMarketplaceChannel")) {
    return false
  }
  return SUPPORTED_SELL_CHANNELS.includes(channel as SupportedSellChannel)
}

export const toResaleSubmission = (
  key: resaleSubmission_resaleSubmission$key
): ResaleSubmission => {
  const { internalID, state, channel, recommendedPriceMin, recommendedPriceMax } = readInlineData(
    resaleSubmissionFragment,
    key
  )
  const currency = recommendedPriceMin?.currencyPrefix
  const min = recommendedPriceMin?.amount
  const max = recommendedPriceMax?.amount

  return {
    internalID,
    state,
    channel: isSupportedSellChannel(channel) ? channel : null,
    recommendedPriceRange: currency && min && max ? `${currency}${min}–${max}` : null,
  }
}

const resaleSubmissionFragment = graphql`
  fragment resaleSubmission_resaleSubmission on ResaleSubmission @inline {
    internalID
    state
    channel
    recommendedPriceMin {
      currencyPrefix
      amount
    }
    recommendedPriceMax {
      amount
    }
  }
`
