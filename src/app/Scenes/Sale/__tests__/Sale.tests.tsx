import { act, screen, waitFor } from "@testing-library/react-native"
import { SaleQueryRenderer } from "app/Scenes/Sale/Sale"
import { navigate } from "app/system/navigation/navigate"
import { flushPromiseQueue } from "app/utils/tests/flushPromiseQueue"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { DateTime } from "luxon"
import { Suspense } from "react"
import { MockPayloadGenerator, createMockEnvironment } from "relay-test-utils"

jest.mock("app/Scenes/Sale/Components/RegisterToBidButton", () => {
  const { View } = jest.requireActual("react-native")
  return {
    RegisterToBidButtonContainer: () => <View testID="register-to-bid-button" />,
  }
})

describe("Sale", () => {
  let mockEnvironment: ReturnType<typeof createMockEnvironment>

  const TestRenderer = () => (
    <Suspense fallback={null}>
      <SaleQueryRenderer saleID="sale-id" environment={mockEnvironment} />
    </Suspense>
  )

  beforeEach(() => {
    mockEnvironment = createMockEnvironment()
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it("switches to live auction view when sale goes live", async () => {
    await renderWithWrappers(<TestRenderer />)
    mockEnvironment.mock.resolveMostRecentOperation((operation) =>
      MockPayloadGenerator.generate(operation, {
        Sale: () => ({
          slug: "live-sale-slug",
          startAt: DateTime.now().minus({ day: 1 }).toISO(),
          liveStartAt: DateTime.now().minus({ second: 1 }).toISO(),
          endAt: DateTime.now().plus({ day: 1 }).toISO(),
          timeZone: "Europe/Berlin",
          coverImage: {
            url: "cover image url",
          },
          name: "sale name",
          internalID: "the-sale-internal",
        }),
      })
    )

    expect(navigate).toHaveBeenCalledTimes(0)

    await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1), { timeout: 10000 })

    expect(navigate).toHaveBeenCalledWith("https://live-staging.artsy.net/live-sale-slug", {})
  })

  it("switches to live auction view when sale goes live with no endAt", async () => {
    await renderWithWrappers(<TestRenderer />)
    mockEnvironment.mock.resolveMostRecentOperation((operation) =>
      MockPayloadGenerator.generate(operation, {
        Sale: () => ({
          slug: "live-sale-slug",
          startAt: DateTime.now().minus({ day: 1 }).toISO(),
          liveStartAt: DateTime.now().minus({ second: 1 }).toISO(),
          endAt: null,
          timeZone: "Europe/Berlin",
          coverImage: {
            url: "cover image url",
          },
          name: "sale name",
          internalID: "the-sale-internal",
        }),
      })
    )

    expect(navigate).toHaveBeenCalledTimes(0)
    await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1))
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith("https://live-staging.artsy.net/live-sale-slug", {})
    )
  })

  it("shows a not-found state instead of the skeleton when the sale doesn’t exist", async () => {
    await renderWithWrappers(<TestRenderer />)

    mockEnvironment.mock.resolveMostRecentOperation((operation) =>
      MockPayloadGenerator.generate(operation, {
        Query: () => ({ sale: null }),
      })
    )

    expect(await screen.findByText("Auction not found")).toBeOnTheScreen()
    expect(screen.getByText("Back")).toBeOnTheScreen()
  })

  it("doesn't switch to live auction view when sale is closed", async () => {
    await renderWithWrappers(<TestRenderer />)

    mockEnvironment.mock.resolveMostRecentOperation((operation) =>
      MockPayloadGenerator.generate(operation, {
        Sale: () => ({
          slug: "closed-sale-slug",
          startAt: DateTime.now().minus({ days: 2 }).toISO(),
          liveStartAt: DateTime.now().minus({ days: 2 }).toISO(),
          endAt: DateTime.now().minus({ day: 1 }).toISO(),
          timeZone: "Europe/Berlin",
          name: "closed!",
        }),
      })
    )

    expect(navigate).toHaveBeenCalledTimes(0)

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledTimes(0)
    })
  })

  it("renders a Register button when registrations are open", async () => {
    await renderWithWrappers(<TestRenderer />)

    await act(async () => {
      mockEnvironment.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Sale: () => ({
            slug: "regular-sale-slug",
            startAt: DateTime.now().plus({ day: 1 }).toISO(),
            liveStartAt: DateTime.now().plus({ days: 2 }).toISO(),
            endAt: DateTime.now().plus({ days: 3 }).toISO(),
            registrationEndsAt: DateTime.now().plus({ hours: 3 }).toISO(),
            name: "regular sale!",
          }),
        })
      )
      await flushPromiseQueue()
    })

    expect(await screen.findAllByTestId("register-to-bid-button")).toHaveLength(1)
  })

  it("doesn't render a Register button when registrations ended", async () => {
    await renderWithWrappers(<TestRenderer />)
    await act(async () => {
      mockEnvironment.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Sale: () => ({
            slug: "reg-ended-sale-slug",
            startAt: DateTime.now().minus({ days: 3 }).toISO(),
            liveStartAt: DateTime.now().minus({ days: 2 }).toISO(),
            endAt: DateTime.now().plus({ days: 3 }).toISO(),
            registrationEndsAt: DateTime.now().minus({ hours: 3 }).toISO(),
            name: "reg ended sale!",
          }),
        })
      )
      await flushPromiseQueue()
    })

    expect(screen.queryAllByTestId("register-to-bid-button")).toHaveLength(0)
  })

  it("doesn't render a Register button when it's closed", async () => {
    await renderWithWrappers(<TestRenderer />)

    await act(async () => {
      mockEnvironment.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Sale: () => ({
            slug: "closed-sale-slug",
            startAt: DateTime.now().minus({ days: 3 }).toISO(),
            liveStartAt: DateTime.now().minus({ days: 2 }).toISO(),
            endAt: DateTime.now().minus({ day: 1 }).toISO(),
            name: "closed sale!",
          }),
        })
      )
      await flushPromiseQueue()
    })

    expect(screen.queryAllByTestId("register-to-bid-button")).toHaveLength(0)
  })

  it("renders the banner when the sale has cascading end times", async () => {
    await renderWithWrappers(<TestRenderer />)

    await act(async () => {
      mockEnvironment.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Sale: () => ({
            slug: "cascading-sale-slug",
            startAt: DateTime.now().minus({ days: 3 }).toISO(),
            liveStartAt: DateTime.now().minus({ days: 2 }).toISO(),
            endAt: DateTime.now().plus({ day: 1 }).toISO(),
            name: "Cascading Sale",
            cascadingEndTimeIntervalMinutes: 1,
            isClosed: false,
          }),
        })
      )
      await flushPromiseQueue()
    })

    expect(await screen.findAllByText("Learn more about cascading end times")).toHaveLength(1)
  })

  it("doesn't render the banner when the sale does not have cascading end times", async () => {
    await renderWithWrappers(<TestRenderer />)

    await act(async () => {
      mockEnvironment.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Sale: () => ({
            slug: "non-cascading-sale-slug",
            startAt: DateTime.now().minus({ days: 3 }).toISO(),
            liveStartAt: DateTime.now().minus({ days: 2 }).toISO(),
            endAt: DateTime.now().plus({ day: 1 }).toISO(),
            name: "Non Cascading Sale",
            cascadingEndTimeIntervalMinutes: null,
            isClosed: false,
          }),
        })
      )
      await flushPromiseQueue()
    })

    expect(screen.queryAllByText("Learn more about cascading end times")).toHaveLength(0)
  })

  it("doesn't render the banner when the sale has cascading end times but the sale is closed", async () => {
    await renderWithWrappers(<TestRenderer />)

    await act(async () => {
      mockEnvironment.mock.resolveMostRecentOperation((operation) =>
        MockPayloadGenerator.generate(operation, {
          Sale: () => ({
            slug: "closed-cascading-sale-slug",
            startAt: DateTime.now().minus({ days: 3 }).toISO(),
            liveStartAt: DateTime.now().minus({ days: 2 }).toISO(),
            endAt: DateTime.now().minus({ day: 1 }).toISO(),
            name: "Closed Cascading Sale",
            cascadingEndTimeIntervalMinutes: 1,
            isClosed: true,
          }),
        })
      )
      await flushPromiseQueue()
    })

    expect(screen.queryAllByText("Learn more about cascading end times")).toHaveLength(0)
  })
})
