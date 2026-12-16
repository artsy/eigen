import { sellConditionSchema } from "app/Scenes/Sell/State/sellConditionSchema"

describe("sellConditionSchema", () => {
  describe("for a listing", () => {
    const schema = sellConditionSchema("MARKETPLACE")

    it("passes with a rating and an asking price", () => {
      expect(
        schema.isValidSync({ rating: "FAIR", askingPrice: "3200", hasCertificate: false })
      ).toBe(true)
    })

    it("needs a rating", () => {
      expect(schema.isValidSync({ rating: null, askingPrice: "3200", hasCertificate: false })).toBe(
        false
      )
    })

    it("needs an asking price in whole dollars", () => {
      expect(schema.isValidSync({ rating: "FAIR", askingPrice: "", hasCertificate: false })).toBe(
        false
      )
      expect(schema.isValidSync({ rating: "FAIR", askingPrice: "0", hasCertificate: false })).toBe(
        false
      )
      expect(
        schema.isValidSync({ rating: "FAIR", askingPrice: "3200.50", hasCertificate: false })
      ).toBe(false)
    })
  })

  describe("for an auction", () => {
    const schema = sellConditionSchema("AUCTION")

    it("needs a rating and a certificate answer, but no price", () => {
      expect(schema.isValidSync({ rating: "FAIR", askingPrice: "", hasCertificate: false })).toBe(
        true
      )
      expect(schema.isValidSync({ rating: null, askingPrice: "", hasCertificate: false })).toBe(
        false
      )
    })
  })

  describe.each(["AUCTION", "MARKETPLACE"] as const)("the certificate answer for %s", (channel) => {
    const schema = sellConditionSchema(channel)
    const answers = { rating: "FAIR", askingPrice: "3200" }

    it("accepts Yes or No", () => {
      expect(schema.isValidSync({ ...answers, hasCertificate: true })).toBe(true)
      expect(schema.isValidSync({ ...answers, hasCertificate: false })).toBe(true)
    })

    it("is required", () => {
      expect(schema.isValidSync({ ...answers, hasCertificate: null })).toBe(false)
      expect(schema.isValidSync(answers)).toBe(false)
    })
  })
})
