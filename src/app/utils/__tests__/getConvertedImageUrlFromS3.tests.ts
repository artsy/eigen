import { getConvertedImageUrlFromS3 } from "app/utils/getConvertedImageUrlFromS3"

jest.mock("app/Components/PhotoRow/utils/gemini/getConvectionGeminiKey", () => ({
  getConvectionGeminiKey: jest.fn().mockResolvedValue("convection-key"),
}))
jest.mock("app/Components/PhotoRow/utils/gemini/getGeminiCredentialsForEnvironment", () => ({
  getGeminiCredentialsForEnvironment: jest.fn().mockResolvedValue({
    credentials: "credentials",
    policyEncoded: "policy",
    signature: "signature",
    policyDocument: {
      conditions: { bucket: "bucket", geminiKey: "gemini-key", successActionStatus: "201" },
    },
  }),
}))

describe("getConvertedImageUrlFromS3", () => {
  let uploadedKey: string | undefined
  const originalXMLHttpRequest = (global as any).XMLHttpRequest
  const originalFormData = (global as any).FormData

  beforeEach(() => {
    uploadedKey = undefined
    ;(global as any).FormData = class {
      fields: Record<string, unknown> = {}
      append(name: string, value: unknown) {
        this.fields[name] = value
      }
    }
    ;(global as any).XMLHttpRequest = class {
      status = 201
      upload = {}
      onload?: () => void
      open = jest.fn()
      setRequestHeader = jest.fn()
      send = (formData: { fields: Record<string, unknown> }) => {
        uploadedKey = formData.fields.key as string
        this.onload?.()
      }
    }
  })

  afterEach(() => {
    ;(global as any).XMLHttpRequest = originalXMLHttpRequest
    ;(global as any).FormData = originalFormData
  })

  it("names the S3 object after the image file", async () => {
    const url = await getConvertedImageUrlFromS3("file:///tmp/photos/IMG_0042.jpg")

    expect(uploadedKey).toBe("gemini-key+/IMG_0042.jpg")
    expect(url).toBe("https://bucket.s3.amazonaws.com/gemini-key+/IMG_0042.jpg")
  })

  it("replaces characters that would break the URL", async () => {
    const url = await getConvertedImageUrlFromS3("file:///tmp/photos/my photo#1?.jpg")

    expect(uploadedKey).toBe("gemini-key+/my_photo_1_.jpg")
    expect(url).toBe("https://bucket.s3.amazonaws.com/gemini-key+/my_photo_1_.jpg")
  })

  it("falls back to a default file name when the path has none", async () => {
    const url = await getConvertedImageUrlFromS3("file:///tmp/photos/")

    expect(uploadedKey).toBe("gemini-key+/photo.jpg")
    expect(url).not.toContain("undefined")
  })
})
