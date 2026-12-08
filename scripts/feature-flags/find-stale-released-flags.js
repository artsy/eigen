#!/usr/bin/env node

// @ts-check
"use strict"

/**
 * Lists the feature flags that are safe to clean up: released (`readyForRelease: true`) for
 * longer than the given number of days, switched on in Echo, not marked `longLived: true`, and
 * with no cleanup PR yet.
 *
 * Used by .github/workflows/cleanup-released-feature-flags.yml. Prints a JSON array of flag names.
 *
 * Usage: node scripts/feature-flags/find-stale-released-flags.js [--min-age-days 60] [--max 3]
 *
 * A flag counts as released on the date of the commit that last touched its
 * `readyForRelease: true` line (git blame), so the job needs the file's full history.
 */

const { execFileSync } = require("child_process")
const fs = require("fs")

const FEATURES_PATH = "src/app/store/config/features.ts"
const ECHO_URL = "https://echo.artsy.net/Echo.json"
const BRANCH_PREFIX = "feature-flag-cleanup/"

/**
 * Parses the `features` object of features.ts.
 * Returns each flag with its echo key, whether it's released or long-lived, and the 1-based line
 * of its `readyForRelease` entry.
 *
 * @param {string} content
 * @returns {{ name: string, readyForRelease: boolean, longLived?: boolean, echoFlagKey?: string, readyForReleaseLine?: number }[]}
 */
function parseFlags(content) {
  const lines = content.split("\n")
  const start = lines.findIndex((line) => /^export const features\s*=/.test(line))
  if (start === -1) {
    throw new Error(`Couldn't find \`export const features\` in ${FEATURES_PATH}`)
  }

  /** @type {ReturnType<typeof parseFlags>} */
  const flags = []
  /** @type {ReturnType<typeof parseFlags>[number] | undefined} */
  let current

  for (let i = start + 1; i < lines.length; i++) {
    const line = lines[i]
    if (/^}/.test(line)) break // end of the features object

    const flagMatch = line.match(/^ {2}(\w+):\s*{/)
    if (flagMatch) {
      current = { name: flagMatch[1], readyForRelease: false }
      flags.push(current)
      continue
    }
    if (!current) continue

    const readyMatch = line.match(/^\s*readyForRelease:\s*(true|false)\b/)
    if (readyMatch) {
      current.readyForRelease = readyMatch[1] === "true"
      current.readyForReleaseLine = i + 1
    }
    if (/^\s*longLived:\s*true\b/.test(line)) {
      current.longLived = true
    }
    const echoMatch = line.match(/^\s*echoFlagKey:\s*"(\w+)"/)
    if (echoMatch) {
      current.echoFlagKey = echoMatch[1]
    }
  }

  return flags
}

/**
 * Picks the flags to clean up.
 *
 * @param {object} args
 * @param {ReturnType<typeof parseFlags>} args.flags
 * @param {(line: number) => Date} args.releasedAt when the flag's readyForRelease line was last changed
 * @param {Record<string, boolean>} args.echoValues Echo feature values by name
 * @param {(flag: string) => boolean} args.hasCleanupPR whether a cleanup PR (any state) exists
 * @param {Date} args.now
 * @param {number} args.minAgeDays
 * @returns {{ name: string, releasedAt: string }[]}
 */
function selectStaleFlags({ flags, releasedAt, echoValues, hasCleanupPR, now, minAgeDays }) {
  const cutoff = now.getTime() - minAgeDays * 24 * 60 * 60 * 1000
  const result = []

  for (const flag of flags) {
    if (!flag.readyForRelease || !flag.readyForReleaseLine) continue
    // Kept on purpose, as a remote switch.
    if (flag.longLived) continue
    // Only clean up flags that are on for everyone. A released flag that's off in Echo was
    // probably switched off on purpose.
    if (!flag.echoFlagKey || echoValues[flag.echoFlagKey] !== true) continue

    const date = releasedAt(flag.readyForReleaseLine)
    if (date.getTime() > cutoff) continue
    // A closed PR means someone decided to keep the flag (or is handling it), so don't reopen it.
    if (hasCleanupPR(flag.name)) continue

    result.push({ name: flag.name, releasedAt: date.toISOString() })
  }

  // Oldest first
  return result.sort((a, b) => a.releasedAt.localeCompare(b.releasedAt))
}

/** @param {number} line */
function blameDate(line) {
  const out = execFileSync(
    "git",
    ["blame", "--porcelain", "-L", `${line},${line}`, "--", FEATURES_PATH],
    { encoding: "utf8" }
  )
  const match = out.match(/^committer-time (\d+)$/m)
  if (!match) throw new Error(`git blame gave no date for ${FEATURES_PATH}:${line}`)
  return new Date(Number(match[1]) * 1000)
}

/** @param {string} flag */
function hasCleanupPR(flag) {
  const repo = process.env.GITHUB_REPOSITORY || "artsy/eigen"
  const owner = repo.split("/")[0]
  const out = execFileSync(
    "gh",
    ["api", `repos/${repo}/pulls?state=all&per_page=1&head=${owner}:${BRANCH_PREFIX}${flag}`],
    { encoding: "utf8" }
  )
  return JSON.parse(out).length > 0
}

async function fetchEchoValues() {
  const response = await fetch(ECHO_URL)
  if (!response.ok) throw new Error(`Echo returned ${response.status}`)
  /** @type {{ features: { name: string, value: boolean }[] }} */
  const echo = await response.json()
  return Object.fromEntries(echo.features.map((f) => [f.name, f.value]))
}

/** @param {string[]} argv */
function parseArgs(argv) {
  const args = { minAgeDays: 60, max: 3 }
  /** @param {string | undefined} value */
  const toNumber = (value) => (value === undefined || value.trim() === "" ? NaN : Number(value))
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--min-age-days") args.minAgeDays = toNumber(argv[++i])
    else if (argv[i] === "--max") args.max = toNumber(argv[++i])
  }
  if (
    !Number.isFinite(args.minAgeDays) ||
    args.minAgeDays < 0 ||
    !Number.isInteger(args.max) ||
    args.max < 0
  ) {
    throw new Error(`Bad arguments: ${argv.join(" ")}`)
  }
  return args
}

async function main() {
  const { minAgeDays, max } = parseArgs(process.argv.slice(2))
  const flags = parseFlags(fs.readFileSync(FEATURES_PATH, "utf8"))
  const echoValues = await fetchEchoValues()

  const stale = selectStaleFlags({
    flags,
    releasedAt: blameDate,
    echoValues,
    hasCleanupPR,
    now: new Date(),
    minAgeDays,
  })

  for (const flag of stale) {
    console.error(`${flag.name}: released ${flag.releasedAt}`)
  }
  console.log(JSON.stringify(stale.slice(0, max).map((f) => f.name)))
}

module.exports = { parseFlags, parseArgs, selectStaleFlags, BRANCH_PREFIX }

if (require.main === module) {
  main().catch((error) => {
    console.error(error)
    process.exit(1)
  })
}
