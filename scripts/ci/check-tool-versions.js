#!/usr/bin/env node

// Fails when a tool version is written down in more than one place and the copies disagree.
//
// Sources of truth: .tool-versions (Node, Ruby, Java, Yarn) and ios-config.json (Xcode, simulator).
// Everything else is derived from them, or is a fallback that has to match:
//   .nvmrc, .ruby-version, package.json (engines, packageManager), and the parameter defaults in
//   .circleci/continue_config.yml (the setup job normally overrides those at runtime).
// There is no YAML parser dependency, so the CircleCI defaults are read with narrow regexes.

// @ts-check
"use strict"

const fs = require("fs")

/** @param {string} file */
const read = (file) => fs.readFileSync(file, "utf8")

/**
 * @param {string} content
 * @returns {Record<string, string>}
 */
const parseToolVersions = (content) => {
  /** @type {Record<string, string>} */
  const versions = {}
  for (const line of content.split("\n")) {
    const [tool, version] = line.trim().split(/\s+/)
    if (tool && version) versions[tool] = version
  }
  return versions
}

/** "zulu-17.50.19" -> "17", "17.0.2" -> "17" */
const javaMajor = (/** @type {string} */ version) =>
  version.replace(/^[A-Za-z]+-/, "").split(".")[0]

/** "com.apple.CoreSimulator.SimRuntime.iOS-26-4" -> "26.4" */
const simulatorVersion = (/** @type {string} */ runtime) => {
  const match = runtime.match(/iOS-(\d+)-(\d+)$/)
  return match ? `${match[1]}.${match[2]}` : undefined
}

/**
 * Default of a pipeline parameter in continue_config.yml, e.g. `node_version`.
 * @param {string} yaml
 * @param {string} name
 */
const circleParamDefault = (yaml, name) => {
  const match = yaml.match(
    new RegExp(`^  ${name}:\\n    type: \\w+\\n    default: "?([^"#\\n]*?)"?\\s*(#.*)?$`, "m")
  )
  return match ? match[1] : undefined
}

/**
 * @param {{
 *   toolVersions: string
 *   iosConfig: string
 *   nvmrc: string
 *   rubyVersion: string
 *   packageJson: string
 *   continueConfig: string
 * }} files
 * @returns {string[]} one message per mismatch
 */
const findMismatches = (files) => {
  /** @type {string[]} */
  const errors = []
  const tools = parseToolVersions(files.toolVersions)
  const ios = JSON.parse(files.iosConfig)
  const pkg = JSON.parse(files.packageJson)

  /**
   * @param {string} label
   * @param {unknown} actual
   * @param {unknown} expected
   * @param {string} source
   */
  const expectEqual = (label, actual, expected, source) => {
    if (actual !== expected) {
      errors.push(
        `${label} is ${JSON.stringify(actual)}, but ${source} says ${JSON.stringify(expected)}`
      )
    }
  }

  for (const tool of ["nodejs", "ruby", "java", "yarn"]) {
    if (!tools[tool]) errors.push(`.tool-versions has no "${tool}" entry`)
  }

  expectEqual(".nvmrc", files.nvmrc.trim(), tools.nodejs, ".tool-versions (nodejs)")
  expectEqual(".ruby-version", files.rubyVersion.trim(), tools.ruby, ".tool-versions (ruby)")
  expectEqual(
    "package.json engines.node",
    pkg.engines?.node,
    `${(tools.nodejs ?? "").split(".")[0]}.x`,
    ".tool-versions (nodejs major)"
  )
  expectEqual("package.json engines.yarn", pkg.engines?.yarn, tools.yarn, ".tool-versions (yarn)")
  expectEqual(
    "package.json packageManager",
    pkg.packageManager,
    `yarn@${tools.yarn}`,
    ".tool-versions (yarn)"
  )

  const defaults = {
    node_version: tools.nodejs,
    java_version: tools.java ? javaMajor(tools.java) : undefined,
    xcode_version: ios.xcode_version,
    simulator_version: simulatorVersion(ios.simulator_runtime ?? ""),
    iphone_model: ios.iphone_model,
  }
  for (const [name, expected] of Object.entries(defaults)) {
    expectEqual(
      `.circleci/continue_config.yml parameter ${name} default`,
      circleParamDefault(files.continueConfig, name),
      expected,
      name === "node_version" || name === "java_version" ? ".tool-versions" : "ios-config.json"
    )
  }

  return errors
}

module.exports = {
  parseToolVersions,
  javaMajor,
  simulatorVersion,
  circleParamDefault,
  findMismatches,
}

// @ts-ignore
if (require.main === module) {
  const errors = findMismatches({
    toolVersions: read(".tool-versions"),
    iosConfig: read("ios-config.json"),
    nvmrc: read(".nvmrc"),
    rubyVersion: read(".ruby-version"),
    packageJson: read("package.json"),
    continueConfig: read(".circleci/continue_config.yml"),
  })
  if (errors.length) {
    console.error(
      "Tool versions are out of sync. .tool-versions and ios-config.json are the sources of truth:\n"
    )
    errors.forEach((error) => console.error(`  - ${error}`))
    process.exit(1)
  }
  console.log("Tool versions are in sync.")
}
