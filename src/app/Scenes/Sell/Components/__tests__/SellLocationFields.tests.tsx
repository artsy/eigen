import { fireEvent, screen, within } from "@testing-library/react-native"
import { SellLocationFieldsTestQuery } from "__generated__/SellLocationFieldsTestQuery.graphql"
import { SellLocationFields } from "app/Scenes/Sell/Components/SellLocationFields"
import { SellLocationStore, SellSavedAddress } from "app/Scenes/Sell/State/SellLocationStore"
import { SupportedSellChannel } from "app/utils/sellChannels"
import { setupTestWrapper } from "app/utils/tests/setupTestWrapper"
import { useEffect } from "react"
import { graphql } from "react-relay"

const address = (internalID: string, overrides: Partial<SellSavedAddress> = {}) => ({
  internalID,
  name: `Collector ${internalID}`,
  addressLine1: `${internalID} Main St`,
  addressLine2: null,
  city: "New York",
  region: "NY",
  postalCode: "10013",
  country: "US",
  isDefault: false,
  ...overrides,
})

const addressConnection = (addresses: ReturnType<typeof address>[]) => ({
  edges: addresses.map((node) => ({ node })),
})

const onAddress = jest.fn()

// Reports each address the store picks, so tests can check the selection
const AddressSpy: React.FC = () => {
  const selected = SellLocationStore.useStoreState((state) => state.address)

  useEffect(() => {
    if (selected) {
      onAddress(selected)
    }
  }, [selected])

  return null
}

const TestLocationFields: React.FC<{
  me: SellLocationFieldsTestQuery["response"]["me"]
  channelKind?: SupportedSellChannel
}> = ({ me, channelKind }) => (
  <SellLocationStore.Provider>
    <SellLocationFields me={me!} channelKind={channelKind} />
    <AddressSpy />
  </SellLocationStore.Provider>
)

const { renderWithRelay } = setupTestWrapper<
  SellLocationFieldsTestQuery,
  { channelKind?: SupportedSellChannel }
>({
  Component: TestLocationFields,
  query: graphql`
    query SellLocationFieldsTestQuery @relay_test_operation {
      me {
        ...SellLocationFields_me
      }
    }
  `,
})

describe("SellLocationFields", () => {
  afterEach(() => {
    jest.clearAllMocks()
  })

  it("tells an auction seller the specialist plans collection and shipping", async () => {
    await renderWithRelay(
      { Me: () => ({ addressConnection: addressConnection([]) }) },
      {
        channelKind: "AUCTION",
      }
    )

    expect(
      screen.getByText("Your specialist uses this to plan collection and shipping.")
    ).toBeOnTheScreen()
    expect(
      screen.queryByText("We use this to estimate shipping and arrange pickup.")
    ).not.toBeOnTheScreen()
  })

  it("tells a listing seller the address helps estimate shipping", async () => {
    await renderWithRelay({ Me: () => ({ addressConnection: addressConnection([]) }) })

    expect(
      screen.getByText("We use this to estimate shipping and arrange pickup.")
    ).toBeOnTheScreen()
  })

  it("shows the default US address as the chosen one", async () => {
    await renderWithRelay({
      Me: () => ({
        addressConnection: addressConnection([
          address("1"),
          address("2", { country: "FR" }),
          address("3", { isDefault: true }),
        ]),
      }),
    })

    const card = within(screen.getByTestId("sell-selected-address"))
    expect(card.getByText(/Default address/i)).toBeOnTheScreen()
    expect(card.getByText("Collector 3")).toBeOnTheScreen()
    expect(card.getByText("3 Main St")).toBeOnTheScreen()
    expect(card.getByText("New York, NY, 10013, US")).toBeOnTheScreen()
    expect(onAddress).toHaveBeenLastCalledWith(expect.objectContaining({ internalID: "3" }))
  })

  it("leaves out the default label for another address", async () => {
    await renderWithRelay({
      Me: () => ({ addressConnection: addressConnection([address("1")]) }),
    })

    const card = within(screen.getByTestId("sell-selected-address"))
    expect(card.getByText("Collector 1")).toBeOnTheScreen()
    expect(card.queryByText(/Default address/i)).not.toBeOnTheScreen()
  })

  it("chooses another US address from the sheet", async () => {
    await renderWithRelay({
      Me: () => ({
        addressConnection: addressConnection([
          address("1", { isDefault: true }),
          address("2", { country: "FR" }),
          address("3", { addressLine2: "Apt 4B" }),
        ]),
      }),
    })

    await fireEvent.press(screen.getByLabelText("Change address"))

    expect(await screen.findByText("Choose an address")).toBeOnTheScreen()
    // Only US addresses can be picked, so the others aren't listed
    expect(screen.getAllByRole("radio")).toHaveLength(2)
    expect(screen.queryByText("Collector 2")).not.toBeOnTheScreen()
    expect(screen.getByRole("radio", { name: /^Collector 1/ })).toBeChecked()

    await fireEvent.press(screen.getByRole("radio", { name: /^Collector 3, 3 Main St, Apt 4B/ }))
    expect(screen.getByRole("radio", { name: /^Collector 3/ })).toBeChecked()
    expect(onAddress).toHaveBeenLastCalledWith(expect.objectContaining({ internalID: "1" }))

    await fireEvent.press(screen.getByText("Use this address"))

    expect(onAddress).toHaveBeenLastCalledWith(expect.objectContaining({ internalID: "3" }))
    expect(
      within(screen.getByTestId("sell-selected-address")).getByText("3 Main St, Apt 4B")
    ).toBeOnTheScreen()
  })

  it("offers to add an address when there's no US one", async () => {
    await renderWithRelay({
      Me: () => ({ addressConnection: addressConnection([address("1", { country: "FR" })]) }),
    })

    expect(screen.queryByTestId("sell-selected-address")).not.toBeOnTheScreen()
    expect(screen.queryByText("Collector 1")).not.toBeOnTheScreen()

    await fireEvent.press(
      within(screen.getByTestId("sell-address-field")).getByLabelText("Add address")
    )

    expect(await screen.findByLabelText("Full name")).toBeOnTheScreen()
  })

  it("opens the add address form from the sheet", async () => {
    await renderWithRelay({
      Me: () => ({ addressConnection: addressConnection([address("1")]) }),
    })

    await fireEvent.press(screen.getByLabelText("Change address"))
    await fireEvent.press(await screen.findByLabelText("Add new address"))

    expect(await screen.findByLabelText("Full name")).toBeOnTheScreen()
  })
})
