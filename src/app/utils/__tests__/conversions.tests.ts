import { cm2in } from "app/utils/conversions"

describe(cm2in, () => {
  it("converts cm to inches correctly", () => {
    expect(cm2in(1)).toBeCloseTo(0.393)
    expect(cm2in(2.54)).toBeCloseTo(1)
  })
})
