#!/usr/bin/env node
// The only writer of a factory job's state. Stations are prompts; this script decides
// which moves are legal, so a prompt cannot skip a station or a gate.
//
//   job.mjs create <factory> <KEY> [--title "..."]
//   job.mjs next <KEY>                 what to run for the job's current stage, as JSON
//   job.mjs result <KEY>               read the station's first line and make the move it means
//   job.mjs approve <KEY> [--note "..."]   record a person's approval at an approval stop
//   job.mjs advance <KEY> <stage> [--reason "..."]
//   job.mjs worktree <KEY>
//   job.mjs show <KEY>
//   job.mjs list

import { execFileSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const KEY_PATTERN = /^[A-Z][A-Z0-9]+-\d+$/

export class JobError extends Error {}

export const jobsDir = (repo = REPO) => path.join(repo, "factory", "jobs")
export const jobDir = (key, repo = REPO) => path.join(jobsDir(repo), key)

export function loadFactory(name, repo = REPO) {
  const file = path.join(repo, ".claude", "factories", name, "factory.json")
  if (!existsSync(file)) {
    throw new JobError(`no factory named "${name}" (looked for ${path.relative(repo, file)})`)
  }
  return JSON.parse(readFileSync(file, "utf8"))
}

export function loadJob(key, repo = REPO) {
  const file = path.join(jobDir(key, repo), "job.json")
  if (!existsSync(file)) {
    throw new JobError(`no job for ${key}`)
  }
  return JSON.parse(readFileSync(file, "utf8"))
}

function saveJob(job, repo) {
  writeFileSync(path.join(jobDir(job.key, repo), "job.json"), JSON.stringify(job, null, 2) + "\n")
}

export function createJob({ factoryName, key, title = "", repo = REPO, now = new Date() }) {
  if (!KEY_PATTERN.test(key)) {
    throw new JobError(`"${key}" is not a ticket key like PBRW-123`)
  }
  const factory = loadFactory(factoryName, repo)
  const dir = jobDir(key, repo)
  if (existsSync(path.join(dir, "job.json"))) {
    throw new JobError(`${key} already has a job at stage "${loadJob(key, repo).stage}"`)
  }
  mkdirSync(dir, { recursive: true })
  const job = {
    key,
    factory: factory.name,
    title,
    stage: factory.start,
    round: 0,
    branch: `${factory.branchPrefix}${key}`,
    worktree: path.resolve(repo, factory.worktreeRoot, `factory-${key}`),
    history: [{ stage: factory.start, at: now.toISOString() }],
  }
  saveJob(job, repo)
  return job
}

const NEXT_TIER = "@next-tier"
const ROUNDS_USED = "fix rounds"

const fixStation = (factory) => factory.fixStation ?? "fix"
const inTier = (factory, stage) => factory.tiers?.stations.includes(stage) ?? false

/** Where the current station's files live: the job folder, or the tier's folder inside it. */
export function stationDir({ factory, job, dir }) {
  return inTier(factory, job.stage) ? path.join(dir, "tiers", String(job.tier)) : dir
}

const firstLineOf = (file) => readFileSync(file, "utf8").split("\n")[0].trim()

/** Why `job` may not move to `to`, or null when it may. */
export function checkMove({ factory, job, to, dir }) {
  const station = factory.stations[job.stage]
  if (!station) {
    return `${job.key} finished as "${job.stage}"; it cannot move again`
  }
  const stops = [...(factory.stopsFrom[job.stage] ?? []), ...(factory.stopsFrom["*"] ?? [])]
  if (stops.includes(to)) {
    return null
  }
  if (!station.next.includes(to)) {
    const allowed = [...station.next, ...stops].join(", ")
    return `"${job.stage}" cannot move to "${to}". Allowed: ${allowed}`
  }
  if (station.approval && !job.approvals?.[job.stage]) {
    return `"${job.stage}" is waiting for a person; job.mjs approve ${job.key} records their approval`
  }
  const files = stationDir({ factory, job, dir })
  const missing = station.writes.filter((file) => !existsSync(path.join(files, file)))
  if (missing.length > 0) {
    return `"${job.stage}" has not written ${missing.join(", ")}`
  }
  // A station's first `next` is the way forward; the others send the job back for another round.
  const forward = to === station.next[0]
  if (station.passLine && forward) {
    const firstLine = firstLineOf(path.join(files, station.writes[0]))
    if (firstLine !== station.passLine) {
      return `"${job.stage}" did not pass (${station.writes[0]} starts with "${firstLine}")`
    }
  }
  if (to === fixStation(factory) && !forward && job.round >= factory.maxRounds) {
    return `${job.key} has used all ${factory.maxRounds} ${ROUNDS_USED}; move it to "needs-human"`
  }
  return null
}

function tierCount({ factory, dir }) {
  const file = path.join(dir, factory.tiers.planFile)
  const tiers = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).tiers : []
  if (!Array.isArray(tiers) || tiers.length === 0) {
    throw new JobError(`${factory.tiers.planFile} lists no tiers, so there is nothing to build`)
  }
  return tiers.length
}

export function advanceJob({ key, to, reason = "", repo = REPO, now = new Date() }) {
  const job = loadJob(key, repo)
  const factory = loadFactory(job.factory, repo)
  const dir = jobDir(key, repo)
  const refusal = checkMove({ factory, job, to, dir })
  if (refusal) {
    throw new JobError(refusal)
  }
  if (factory.outcomes.includes(to) && to !== "pr-open" && !reason) {
    throw new JobError(`moving to "${to}" needs --reason, so the ticket says why`)
  }

  let stage = to
  const startsTiers = factory.tiers && to === factory.tiers.stations[0] && !inTier(factory, job.stage)
  if (startsTiers) {
    job.tiers = tierCount({ factory, dir })
    job.tier = 1
    job.round = 0
  } else if (to === NEXT_TIER) {
    const more = job.tier < job.tiers
    stage = more ? factory.tiers.stations[0] : factory.tiers.after
    job.tier = more ? job.tier + 1 : job.tier
    job.round = 0
  }
  if (stage === fixStation(factory)) {
    job.round += 1
  }
  job.stage = stage
  job.history.push({
    stage,
    at: now.toISOString(),
    ...(inTier(factory, stage) ? { tier: job.tier } : {}),
    ...(reason ? { reason } : {}),
  })
  saveJob(job, repo)
  return job
}

/** Records a person's approval of the current stop and moves the job on. */
export function approveJob({ key, note = "", repo = REPO, now = new Date() }) {
  const job = loadJob(key, repo)
  const factory = loadFactory(job.factory, repo)
  const station = factory.stations[job.stage]
  if (!station?.approval) {
    throw new JobError(`"${job.stage}" is not an approval stop`)
  }
  job.approvals = { ...job.approvals, [job.stage]: { at: now.toISOString(), ...(note ? { note } : {}) } }
  saveJob(job, repo)
  return advanceJob({ key, to: station.next[0], repo, now })
}

/** Reads the first line the current station wrote and makes the move its factory gives that line. */
export function applyResult({ key, repo = REPO, now = new Date() }) {
  const job = loadJob(key, repo)
  const factory = loadFactory(job.factory, repo)
  const station = factory.stations[job.stage]
  if (!station) {
    throw new JobError(`${key} finished as "${job.stage}"; it cannot move again`)
  }
  if (station.approval) {
    throw new JobError(`"${job.stage}" is waiting for a person; job.mjs approve ${key} records their approval`)
  }
  const dir = jobDir(key, repo)
  const file = path.join(stationDir({ factory, job, dir }), station.writes[0])
  if (!existsSync(file)) {
    throw new JobError(`"${job.stage}" has not written ${station.writes[0]}`)
  }
  const firstLine = firstLineOf(file)
  const results = station.results ?? {}
  const match = Object.keys(results).find((prefix) => prefix !== "*" && firstLine.startsWith(prefix))
  const to = results[match ?? "*"]
  if (!to) {
    throw new JobError(`the "${job.factory}" factory does not say what "${firstLine}" means for "${job.stage}"`)
  }
  const reason = factory.outcomes.includes(to) ? `${firstLine} (see ${station.writes[0]})` : ""
  try {
    return advanceJob({ key, to, reason, repo, now })
  } catch (error) {
    if (error instanceof JobError && error.message.includes(ROUNDS_USED)) {
      return advanceJob({ key, to: "needs-human", reason: `${error.message}. Last result: ${firstLine}`, repo, now })
    }
    throw error
  }
}

/** What the orchestrator should run for the job's current stage. */
export function nextStep({ key, repo = REPO }) {
  const job = loadJob(key, repo)
  const factory = loadFactory(job.factory, repo)
  const station = factory.stations[job.stage]
  if (!station) {
    return { stage: job.stage, kind: "done" }
  }
  if (station.approval) {
    return { stage: job.stage, kind: "approval", shows: station.shows ?? [] }
  }
  const dir = jobDir(key, repo)
  const step = { stage: job.stage, files: path.relative(dir, stationDir({ factory, job, dir })) || "." }
  if (station.worktree && !job.worktreeReady) {
    step.before = `node scripts/factory/job.mjs worktree ${key}`
  }
  const cameFrom = factory.stations[job.history.at(-2)?.stage]
  if (job.stage === fixStation(factory) && job.round > 1 && cameFrom) {
    step.note = `Round ${job.round}: read ${cameFrom.writes[0]} from the "${job.history.at(-2).stage}" station.`
  }
  let tier
  if (inTier(factory, job.stage)) {
    tier = JSON.parse(readFileSync(path.join(dir, factory.tiers.planFile), "utf8")).tiers[job.tier - 1]
    step.tier = `${job.tier} of ${job.tiers}: ${tier.name}`
  }
  if (station.script) {
    return { ...step, kind: "script", script: station.script }
  }
  return {
    ...step,
    kind: "agent",
    model: station.model === "@tier" ? tier.model : station.model,
    prompt: path.join(".claude", "factories", factory.name, station.prompt),
  }
}

function run(command, args, cwd, env = {}) {
  return execFileSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, ...env },
  })
}

/**
 * Creates the job's worktree on its branch and fills in what git does not carry.
 * Each step is skipped when already done, so a run that stopped halfway can be repeated.
 */
export function createWorktree({ key, repo = REPO }) {
  const job = loadJob(key, repo)
  const factory = loadFactory(job.factory, repo)
  if (job.worktreeReady) {
    return job.worktree
  }
  if (!existsSync(job.worktree)) {
    run("git", ["fetch", "--quiet", "origin", factory.baseBranch], repo)
    mkdirSync(path.dirname(job.worktree), { recursive: true })
    // husky's post-checkout hook needs node_modules, which the new worktree does not have yet
    const add = ["worktree", "add", "-b", job.branch, job.worktree, `origin/${factory.baseBranch}`]
    run("git", add, repo, { HUSKY: "0" })
  }
  for (const file of factory.worktreeFiles) {
    if (existsSync(path.join(repo, file)) && !existsSync(path.join(job.worktree, file))) {
      run("cp", [path.join(repo, file), path.join(job.worktree, file)], repo)
    }
  }
  for (const dir of factory.worktreeClones) {
    if (existsSync(path.join(repo, dir)) && !existsSync(path.join(job.worktree, dir))) {
      // -c clones on APFS: a real directory, almost no extra disk, no symlinks for Metro to trip on
      run("cp", ["-c", "-R", path.join(repo, dir), path.join(job.worktree, dir)], repo)
    }
  }
  for (const command of factory.worktreeSetup) {
    run("sh", ["-c", command], job.worktree)
  }
  job.worktreeReady = true
  saveJob(job, repo)
  return job.worktree
}

export function listJobs(repo = REPO) {
  if (!existsSync(jobsDir(repo))) {
    return []
  }
  return readdirSync(jobsDir(repo))
    .filter((name) => existsSync(path.join(jobsDir(repo), name, "job.json")))
    .map((name) => loadJob(name, repo))
}

function flag(args, name) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}

function describe(job) {
  const tier = job.tiers && job.history.at(-1).tier ? `, tier ${job.tier} of ${job.tiers}` : ""
  const round = job.round > 1 ? `, round ${job.round}` : ""
  console.log(`${job.key}: now at "${job.stage}"${tier}${round}`)
}

function main([command, ...args]) {
  switch (command) {
    case "create": {
      const job = createJob({ factoryName: args[0], key: args[1], title: flag(args, "--title") })
      console.log(`${job.key}: created at "${job.stage}" (${path.relative(REPO, jobDir(job.key))})`)
      return
    }
    case "advance":
      describe(advanceJob({ key: args[0], to: args[1], reason: flag(args, "--reason") }))
      return
    case "next":
      console.log(JSON.stringify(nextStep({ key: args[0] }), null, 2))
      return
    case "result":
      describe(applyResult({ key: args[0] }))
      return
    case "approve":
      describe(approveJob({ key: args[0], note: flag(args, "--note") }))
      return
    case "worktree":
      console.log(createWorktree({ key: args[0] }))
      return
    case "show":
      console.log(JSON.stringify(loadJob(args[0]), null, 2))
      return
    case "list":
      for (const job of listJobs()) {
        console.log(`${job.key}\t${job.factory}\t${job.stage}\tround ${job.round}\t${job.title}`)
      }
      return
    default:
      throw new JobError("usage: job.mjs create|next|result|approve|advance|worktree|show|list (see the header of this file)")
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    if (!(error instanceof JobError)) {
      throw error
    }
    console.error(`job: ${error.message}`)
    process.exit(1)
  }
}
