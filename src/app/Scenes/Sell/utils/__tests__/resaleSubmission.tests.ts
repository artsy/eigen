import {
  ResaleSubmission,
  isResaleSubmissionSellable,
  isSupportedSellChannel,
} from "app/Scenes/Sell/utils/resaleSubmission"
import { __globalStoreTestUtils__ } from "app/store/GlobalStore"

const resaleSubmission = (overrides: Partial<ResaleSubmission>): ResaleSubmission => ({
  internalID: "resale-submission-1",
  state: "ACCEPTED",
  channel: "MARKETPLACE",
  recommendedPriceRange: null,
  ...overrides,
})

describe("isSupportedSellChannel", () => {
  it("always supports an auction", () => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMarketplaceChannel: false })
    expect(isSupportedSellChannel("AUCTION")).toBe(true)
  })

  it("supports the marketplace only while the Artsy Listing channel is on", () => {
    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMarketplaceChannel: true })
    expect(isSupportedSellChannel("MARKETPLACE")).toBe(true)

    __globalStoreTestUtils__?.injectFeatureFlags({ AREnableSellMarketplaceChannel: false })
    expect(isSupportedSellChannel("MARKETPLACE")).toBe(false)
  })

  it("doesn’t support a channel the app doesn’t know", () => {
    expect(isSupportedSellChannel("SOMETHING_NEW")).toBe(false)
    expect(isSupportedSellChannel(null)).toBe(false)
  })
})

describe("isResaleSubmissionSellable", () => {
  it("sells an accepted submission on a channel the app supports", () => {
    expect(isResaleSubmissionSellable(resaleSubmission({}))).toBe(true)
  })

  it("doesn’t sell an accepted submission on a channel the app doesn’t know", () => {
    expect(isResaleSubmissionSellable(resaleSubmission({ channel: null }))).toBe(false)
  })

  it("doesn’t sell a rejected, listed or missing submission", () => {
    expect(isResaleSubmissionSellable(resaleSubmission({ state: "REJECTED", channel: null }))).toBe(
      false
    )
    expect(isResaleSubmissionSellable(resaleSubmission({ state: "LISTED" }))).toBe(false)
    expect(isResaleSubmissionSellable(undefined)).toBe(false)
  })
})
