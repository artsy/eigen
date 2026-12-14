import { savedAnswers_conditionStep$key } from "__generated__/savedAnswers_conditionStep.graphql"
import { savedAnswers_shippingStep$key } from "__generated__/savedAnswers_shippingStep.graphql"
import { isSellConditionRating } from "app/Scenes/Sell/Components/SellConditionRatingPicker"
import { SellConditionSavedAnswers } from "app/Scenes/Sell/State/SellConditionStore"
import {
  SellCourierHandoff,
  SellPackaging,
  SellPacker,
  SellSavedAddress,
  isSellableAddress,
} from "app/Scenes/Sell/State/SellLocationStore"
import { graphql, readInlineData } from "react-relay"

type KnownValue<T extends string> = Exclude<T, "%future added value">

const known = <T extends string>(value: T | null | undefined): KnownValue<T> | null =>
  value && value !== "%future added value" ? (value as KnownValue<T>) : null

/** Step 2’s answers saved on a resale submission, to fill the step in again */
export const toSavedConditionAnswers = (
  key: savedAnswers_conditionStep$key
): SellConditionSavedAnswers => {
  const { condition, priceListed, notes, hasCertificateOfAuthenticity } = readInlineData(
    conditionStepFragment,
    key
  )
  const dollars = Math.round(priceListed?.major ?? 0)

  return {
    rating: isSellConditionRating(condition?.value) ? condition.value : null,
    askingPrice: dollars > 0 ? String(dollars) : "",
    notes: notes ?? "",
    hasCertificate: hasCertificateOfAuthenticity ?? null,
  }
}

/** Step 3’s answers saved on a resale submission, to fill the step in again */
export const toSavedShippingAnswers = (
  key: savedAnswers_shippingStep$key
): {
  packaging: SellPackaging | null
  packer: SellPacker | null
  courierHandoff: SellCourierHandoff | null
  phoneNumber: string
  /** Null when there's none, or it isn't in the US, so step 3 picks the default */
  address: SellSavedAddress | null
} => {
  const { packaging, packer, courierHandoff, phoneNumber, userAddress } = readInlineData(
    shippingStepFragment,
    key
  )

  return {
    address: userAddress && isSellableAddress(userAddress) ? userAddress : null,
    packaging: known(packaging),
    packer: known(packer),
    courierHandoff: known(courierHandoff),
    phoneNumber: phoneNumber?.originalNumber ?? "",
  }
}

const conditionStepFragment = graphql`
  fragment savedAnswers_conditionStep on ResaleSubmission @inline {
    condition {
      value
    }
    priceListed {
      major
    }
    notes
    hasCertificateOfAuthenticity
  }
`

const shippingStepFragment = graphql`
  fragment savedAnswers_shippingStep on ResaleSubmission @inline {
    packaging
    packer
    courierHandoff
    phoneNumber {
      originalNumber
    }
    userAddress {
      internalID
      name
      addressLine1
      addressLine2
      city
      region
      postalCode
      country
      isDefault
    }
  }
`
