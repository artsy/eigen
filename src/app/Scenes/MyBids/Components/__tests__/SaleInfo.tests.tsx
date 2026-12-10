import { screen } from "@testing-library/react-native"
import { SaleInfo } from "app/Scenes/MyBids/Components/SaleInfo"
import { mockHermesIosTimeZoneName } from "app/utils/tests/mockHermesIosTimeZoneName"
import { renderWithWrappers } from "app/utils/tests/renderWithWrappers"
import { DateTime, Settings } from "luxon"

describe("SaleInfo", () => {
  const originalZone = Settings.defaultZone

  beforeEach(() => {
    jest.spyOn(DateTime, "now").mockReturnValue(DateTime.fromISO("2026-12-10T12:00:00Z"))
  })

  afterEach(() => {
    jest.restoreAllMocks()
    Settings.defaultZone = originalZone
  })

  it("shows the closing time with the time zone abbreviation", async () => {
    Settings.defaultZone = "America/New_York"
    await renderWithWrappers(<SaleInfo sale={{ endAt: "2026-12-15T17:00:00Z", status: "open" }} />)

    expect(screen.getByText("Closes Dec. 15th at 12:00 p.m. (EST)")).toBeOnTheScreen()
  })

  it("shows the offset instead of a bare GMT label for zones without an abbreviation", async () => {
    // Hermes on iOS cuts "GMT+7" down to "GMT"; Node's Intl prints "GMT+7"
    mockHermesIosTimeZoneName()
    Settings.defaultZone = "Asia/Ho_Chi_Minh"
    await renderWithWrappers(<SaleInfo sale={{ endAt: "2026-12-15T17:00:00Z", status: "open" }} />)

    expect(screen.getByText("Closes Dec. 16th at 12:00 a.m. (GMT+7)")).toBeOnTheScreen()
  })

  it("shows the offset for live auctions", async () => {
    mockHermesIosTimeZoneName()
    Settings.defaultZone = "Asia/Ho_Chi_Minh"
    await renderWithWrappers(
      <SaleInfo sale={{ liveStartAt: "2026-12-15T17:00:00Z", status: "open" }} />
    )

    expect(
      screen.getByText("Live bidding begins Dec. 16th at 12:00 a.m. (GMT+7)")
    ).toBeOnTheScreen()
  })
})
