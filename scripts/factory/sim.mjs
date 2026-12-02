#!/usr/bin/env node
// Points the booted simulator at a job: Metro serves the job's worktree, and the app is
// relaunched signed in through the e2e launch arguments (see e2e/README.md).
//
//   sim.mjs start <KEY> [--flags FlagA,FlagB] [--takeover]
//   sim.mjs stop <KEY>
//
// The test account comes from FACTORY_TEST_EMAIL and FACTORY_TEST_PASSWORD, read from the
// environment or from the factory's evidence.envFile in the main checkout.

import { execFileSync, spawn } from "node:child_process"
import { existsSync, openSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { jobDir, JobError, loadFactory, loadJob, REPO } from "./job.mjs"

const METRO_PORT = 8081
const METRO_TIMEOUT_MS = 90_000
// The value the example env file ships with
const PLACEHOLDER = "change-me"

const out = (command, args) => {
  try {
    return execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()
  } catch {
    return ""
  }
}

function metroListener() {
  const pid = out("lsof", [`-tiTCP:${METRO_PORT}`, "-sTCP:LISTEN"]).split("\n")[0]
  if (!pid) {
    return null
  }
  const cwd = out("lsof", ["-a", "-p", pid, "-d", "cwd", "-Fn"])
    .split("\n")
    .find((line) => line.startsWith("n"))
    ?.slice(1)
  return { pid: Number(pid), cwd }
}

async function metroRunning() {
  try {
    const response = await fetch(`http://localhost:${METRO_PORT}/status`, { signal: AbortSignal.timeout(2000) })
    return (await response.text()).includes("running")
  } catch {
    return false
  }
}

async function ensureMetro({ job, factory, takeover }) {
  const listener = metroListener()
  if (listener?.cwd === job.worktree) {
    return "already serving this job"
  }
  if (listener) {
    const factoryRoot = path.resolve(REPO, factory.worktreeRoot, "factory-")
    if (!listener.cwd?.startsWith(factoryRoot) && !takeover) {
      throw new JobError(
        `Metro on port ${METRO_PORT} is serving ${listener.cwd}, which is not a factory job. ` +
          "Stop it, or pass --takeover to let the factory stop it."
      )
    }
    process.kill(listener.pid)
  }
  const log = openSync(path.join(jobDir(job.key), "metro.log"), "a")
  spawn("yarn", ["react-native", "start", "--port", String(METRO_PORT)], {
    cwd: job.worktree,
    detached: true,
    stdio: ["ignore", log, log],
  }).unref()
  const deadline = Date.now() + METRO_TIMEOUT_MS
  while (Date.now() < deadline) {
    if ((await metroRunning()) && metroListener()?.cwd === job.worktree) {
      return "started"
    }
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }
  throw new JobError(`Metro did not start within ${METRO_TIMEOUT_MS / 1000}s; see metro.log in the job folder`)
}

function credentials(factory) {
  const values = { ...process.env }
  const file = path.join(REPO, factory.evidence.envFile)
  if (existsSync(file)) {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const match = line.trim().match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
      if (match) {
        values[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2")
      }
    }
  }
  const email = values.FACTORY_TEST_EMAIL
  const password = values.FACTORY_TEST_PASSWORD
  if (!email || !password || password === PLACEHOLDER) {
    throw new JobError(
      `copy ${factory.evidence.envFile}.example to ${factory.evidence.envFile} and set the factory's test account in it`
    )
  }
  return { email, password }
}

function bootedSimulator() {
  const udid = out("xcrun", ["simctl", "list", "devices", "booted"]).match(/[A-F0-9-]{36}/)?.[0]
  if (!udid) {
    throw new JobError("no booted simulator")
  }
  return udid
}

async function start(key, { flags, takeover }) {
  const job = loadJob(key)
  const factory = loadFactory(job.factory)
  if (!existsSync(job.worktree)) {
    throw new JobError(`${key} has no worktree; run job.mjs worktree ${key} first`)
  }
  const { email, password } = credentials(factory)
  const udid = bootedSimulator()
  const metro = await ensureMetro({ job, factory, takeover })
  const args = ["-useE2EInit", "true", "-email", email, "-password", password]
  if (flags) {
    args.push("-enableFeatureFlags", flags)
  }
  execFileSync("xcrun", ["simctl", "launch", "--terminate-running-process", udid, factory.evidence.appId, ...args], {
    stdio: "ignore",
  })
  console.log(`Metro: ${metro}. App relaunched signed in.`)
  console.log(`SESSION=factory-${key} APP_ID=${factory.evidence.appId} UDID=${udid}`)
}

function stop(key) {
  const job = loadJob(key)
  const listener = metroListener()
  if (listener?.cwd === job.worktree) {
    process.kill(listener.pid)
    console.log("Metro stopped.")
  } else {
    console.log("Metro is not serving this job.")
  }
}

async function main([command, key, ...rest]) {
  if (!key || !["start", "stop"].includes(command)) {
    throw new JobError("usage: sim.mjs start <KEY> [--flags A,B] [--takeover] | sim.mjs stop <KEY>")
  }
  if (command === "stop") {
    return stop(key)
  }
  const flagsAt = rest.indexOf("--flags")
  await start(key, { flags: flagsAt >= 0 ? rest[flagsAt + 1] : undefined, takeover: rest.includes("--takeover") })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    if (!(error instanceof JobError)) {
      throw error
    }
    console.error(`sim: ${error.message}`)
    process.exit(1)
  })
}
