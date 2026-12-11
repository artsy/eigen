import * as Yup from "yup"
import type {
  SellCourierHandoff,
  SellPackaging,
  SellPacker,
} from "app/Scenes/Sell/State/SellLocationStore"
import type { SupportedSellChannel } from "app/utils/sellChannels"

const locationFields = {
  address: Yup.object().nullable().required(),
  phoneNumber: Yup.string().trim().required(),
  phoneNumberValid: Yup.boolean().oneOf([true]).required(),
}

const shippingFields = {
  packaging: Yup.mixed<SellPackaging>().oneOf(["FRAMED", "ROLLED", "NO_PREFERENCE"]).required(),
  packer: Yup.mixed<SellPacker>().oneOf(["SELLER", "COURIER", "NO_PREFERENCE"]).required(),
  courierHandoff: Yup.mixed<SellCourierHandoff>()
    .oneOf(["SELLER_DROPOFF", "COURIER_PICKUP", "NO_PREFERENCE"])
    .required(),
}

/** Step 3’s answers for an auction work are complete when this passes */
export const sellAuctionLocationSchema = Yup.object().shape(locationFields).required()

/** Step 3’s answers for a listing are complete when this passes */
export const sellMarketplaceShippingSchema = Yup.object()
  .shape({ ...locationFields, ...shippingFields })
  .required()

/** Step 3’s schema for the channel the work is sold through */
export const sellLocationSchema = (channelKind: SupportedSellChannel) =>
  channelKind === "MARKETPLACE" ? sellMarketplaceShippingSchema : sellAuctionLocationSchema
