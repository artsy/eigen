import {
  circleParamDefault,
  findMismatches,
  javaMajor,
  parseToolVersions,
  simulatorVersion,
} from "../check-tool-versions"

const continueConfig = `
parameters:
  xcode_version:
    type: string
    default: "26.4.1"
  node_version:
    type: string
    default: "24.6.0"
  java_version:
    type: integer
    default: 17
  iphone_model:
    type: string
    default: "iPhone 17 Pro"
  simulator_version:
    type: string
    default: "26.4"
`

const files = {
  // No trailing newline, like the real file.
  toolVersions: "nodejs 24.6.0\nruby 3.4.13\njava zulu-17.50.19\nyarn 4.18.1",
  iosConfig: JSON.stringify({
    xcode_version: "26.4.1",
    iphone_model: "iPhone 17 Pro",
    simulator_runtime: "com.apple.CoreSimulator.SimRuntime.iOS-26-4",
  }),
  nvmrc: "24.6.0\n",
  rubyVersion: "3.4.13\n",
  packageJson: JSON.stringify({
    engines: { node: "24.x", yarn: "4.18.1" },
    packageManager: "yarn@4.18.1",
  }),
  continueConfig,
}

describe("check-tool-versions", () => {
  it("parses .tool-versions without a trailing newline", () => {
    expect(parseToolVersions(files.toolVersions)).toEqual({
      nodejs: "24.6.0",
      ruby: "3.4.13",
      java: "zulu-17.50.19",
      yarn: "4.18.1",
    })
  })

  it("extracts the Java major and simulator version", () => {
    expect(javaMajor("zulu-17.50.19")).toBe("17")
    expect(javaMajor("17.0.2")).toBe("17")
    expect(simulatorVersion("com.apple.CoreSimulator.SimRuntime.iOS-26-4")).toBe("26.4")
  })

  it("reads quoted and unquoted parameter defaults", () => {
    expect(circleParamDefault(continueConfig, "node_version")).toBe("24.6.0")
    expect(circleParamDefault(continueConfig, "java_version")).toBe("17")
    expect(circleParamDefault(continueConfig, "iphone_model")).toBe("iPhone 17 Pro")
    expect(circleParamDefault(continueConfig, "missing")).toBeUndefined()
  })

  it("ignores a trailing comment after a default", () => {
    const yaml = "  java_version:\n    type: integer\n    default: 17 # comment\n"
    expect(circleParamDefault(yaml, "java_version")).toBe("17")
  })

  it("finds no mismatches when everything agrees", () => {
    expect(findMismatches(files)).toEqual([])
  })

  it.each([
    ["nvmrc", { nvmrc: "24.7.0\n" }, ".nvmrc"],
    ["ruby-version", { rubyVersion: "3.4.14\n" }, ".ruby-version"],
    [
      "engines.node",
      {
        packageJson: JSON.stringify({
          engines: { node: "26.x", yarn: "4.18.1" },
          packageManager: "yarn@4.18.1",
        }),
      },
      "engines.node",
    ],
    [
      "packageManager",
      {
        packageJson: JSON.stringify({
          engines: { node: "24.x", yarn: "4.18.1" },
          packageManager: "yarn@4.19.0",
        }),
      },
      "packageManager",
    ],
    [
      "node_version default",
      { continueConfig: continueConfig.replace('"24.6.0"', '"24.24.0"') },
      "node_version",
    ],
    [
      "java_version default",
      { continueConfig: continueConfig.replace("default: 17", "default: 21") },
      "java_version",
    ],
    [
      "xcode default",
      { continueConfig: continueConfig.replace('"26.4.1"', '"26.5"') },
      "xcode_version",
    ],
    [
      "simulator default",
      { continueConfig: continueConfig.replace('"26.4"', '"26.5"') },
      "simulator_version",
    ],
    [
      "iphone default",
      { continueConfig: continueConfig.replace("iPhone 17 Pro", "iPhone 18") },
      "iphone_model",
    ],
  ])("reports a mismatch in %s", (_name, override, expectedText) => {
    const errors = findMismatches({ ...files, ...override })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain(expectedText)
  })

  it("reports a missing tool", () => {
    const errors = findMismatches({ ...files, toolVersions: "nodejs 24.6.0" })
    expect(errors.some((e) => e.includes('no "ruby" entry'))).toBe(true)
  })
})

describe("the repository", () => {
  it("is in sync", () => {
    const fs = require("fs")
    expect(
      findMismatches({
        toolVersions: fs.readFileSync(".tool-versions", "utf8"),
        iosConfig: fs.readFileSync("ios-config.json", "utf8"),
        nvmrc: fs.readFileSync(".nvmrc", "utf8"),
        rubyVersion: fs.readFileSync(".ruby-version", "utf8"),
        packageJson: fs.readFileSync("package.json", "utf8"),
        continueConfig: fs.readFileSync(".circleci/continue_config.yml", "utf8"),
      })
    ).toEqual([])
  })
})
