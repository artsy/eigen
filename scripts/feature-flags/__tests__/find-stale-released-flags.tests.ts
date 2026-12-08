import { parseArgs, parseFlags, selectStaleFlags } from "../find-stale-released-flags"

const content = `
import { something } from "somewhere"

export const features = {
  AROldReleased: {
    readyForRelease: true,
    description: "Old and released",
    echoFlagKey: "AROldReleased",
  },
  ARNotReleased: {
    readyForRelease: false,
    echoFlagKey: "ARNotReleased",
  },
  ARNewReleased: {
    description: "Recently released",
    readyForRelease: true,
    echoFlagKey: "ARNewReleased",
  },
  AROffInEcho: {
    readyForRelease: true,
    echoFlagKey: "AROffInEcho",
  },
  ARHasPR: {
    readyForRelease: true,
    echoFlagKey: "ARHasPR",
  },
} satisfies { [key: string]: FeatureDescriptor }

export const devToggles = {
  DTSomething: {
    readyForRelease: true,
  },
}
`

describe("parseFlags", () => {
  it("parses the flags in the features object only", () => {
    expect(parseFlags(content)).toEqual([
      {
        name: "AROldReleased",
        readyForRelease: true,
        readyForReleaseLine: 6,
        echoFlagKey: "AROldReleased",
      },
      {
        name: "ARNotReleased",
        readyForRelease: false,
        readyForReleaseLine: 11,
        echoFlagKey: "ARNotReleased",
      },
      {
        name: "ARNewReleased",
        readyForRelease: true,
        readyForReleaseLine: 16,
        echoFlagKey: "ARNewReleased",
      },
      {
        name: "AROffInEcho",
        readyForRelease: true,
        readyForReleaseLine: 20,
        echoFlagKey: "AROffInEcho",
      },
      {
        name: "ARHasPR",
        readyForRelease: true,
        readyForReleaseLine: 24,
        echoFlagKey: "ARHasPR",
      },
    ])
  })

  it("throws when there's no features object", () => {
    expect(() => parseFlags("export const other = {}")).toThrow()
  })

  it("reads longLived", () => {
    const flags = parseFlags(`
export const features = {
  ARKeep: {
    readyForRelease: true,
    echoFlagKey: "ARKeep",
    longLived: true,
  },
}
`)
    expect(flags).toEqual([
      {
        name: "ARKeep",
        readyForRelease: true,
        readyForReleaseLine: 4,
        echoFlagKey: "ARKeep",
        longLived: true,
      },
    ])
  })

  it("ignores readyForRelease and echoFlagKey that don't start a line, such as in a comment", () => {
    const flags = parseFlags(`
export const features = {
  ARSomething: {
    readyForRelease: false,
    echoFlagKey: "ARSomething",
    // readyForRelease: true, echoFlagKey: "AROther"
  },
}
`)
    expect(flags).toEqual([
      {
        name: "ARSomething",
        readyForRelease: false,
        readyForReleaseLine: 4,
        echoFlagKey: "ARSomething",
      },
    ])
  })
})

describe("parseArgs", () => {
  it("defaults to 60 days and 3 flags", () => {
    expect(parseArgs([])).toEqual({ minAgeDays: 60, max: 3 })
  })

  it("reads both options", () => {
    expect(parseArgs(["--min-age-days", "30", "--max", "5"])).toEqual({ minAgeDays: 30, max: 5 })
  })

  it("rejects negative, empty or missing values", () => {
    expect(() => parseArgs(["--min-age-days", "-1"])).toThrow()
    expect(() => parseArgs(["--min-age-days", ""])).toThrow()
    expect(() => parseArgs(["--max", ""])).toThrow()
    expect(() => parseArgs(["--max", "-2"])).toThrow()
    expect(() => parseArgs(["--max"])).toThrow()
  })
})

describe("selectStaleFlags", () => {
  const now = new Date("2026-12-07T00:00:00Z")
  const releaseDates: Record<number, string> = {
    6: "2026-01-01T00:00:00Z",
    11: "2025-01-01T00:00:00Z",
    16: "2026-11-01T00:00:00Z",
    20: "2025-01-01T00:00:00Z",
    24: "2025-01-01T00:00:00Z",
  }

  const select = () =>
    selectStaleFlags({
      flags: parseFlags(content),
      releasedAt: (line: number) => new Date(releaseDates[line]),
      echoValues: {
        AROldReleased: true,
        ARNotReleased: true,
        ARNewReleased: true,
        AROffInEcho: false,
        ARHasPR: true,
      },
      hasCleanupPR: (flag: string) => flag === "ARHasPR",
      now,
      minAgeDays: 60,
    })

  it("keeps only flags released long enough ago, on in Echo, with no cleanup PR", () => {
    expect(select()).toEqual([{ name: "AROldReleased", releasedAt: "2026-01-01T00:00:00.000Z" }])
  })

  it("skips long-lived flags", () => {
    const result = selectStaleFlags({
      flags: [
        {
          name: "ARKeep",
          readyForRelease: true,
          readyForReleaseLine: 1,
          echoFlagKey: "ARKeep",
          longLived: true,
        },
      ],
      releasedAt: () => new Date("2020-01-01T00:00:00Z"),
      echoValues: { ARKeep: true },
      hasCleanupPR: () => false,
      now,
      minAgeDays: 60,
    })
    expect(result).toEqual([])
  })

  it("skips flags missing from Echo", () => {
    const result = selectStaleFlags({
      flags: parseFlags(content),
      releasedAt: () => new Date("2020-01-01T00:00:00Z"),
      echoValues: {},
      hasCleanupPR: () => false,
      now,
      minAgeDays: 60,
    })
    expect(result).toEqual([])
  })

  it("sorts the oldest first", () => {
    const result = selectStaleFlags({
      flags: parseFlags(content),
      releasedAt: (line: number) => new Date(line === 6 ? "2025-06-01T00:00:00Z" : "2024-01-01Z"),
      echoValues: { AROldReleased: true, ARNewReleased: true },
      hasCleanupPR: () => false,
      now,
      minAgeDays: 60,
    })
    expect(result.map((f) => f.name)).toEqual(["ARNewReleased", "AROldReleased"])
  })
})
