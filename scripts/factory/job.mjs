#!/usr/bin/env node
// The only writer of a factory job's state. Stations are prompts; this script decides
// which moves are legal, so a prompt cannot skip a station or a gate.
//
//   job.mjs create <factory> <KEY> [--title "..."]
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

/** The stages `job` may move to next, and why a requested one is refused. */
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
  const missing = station.writes.filter((file) => !existsSync(path.join(dir, file)))
  if (missing.length > 0) {
    return `"${job.stage}" has not written ${missing.join(", ")}`
  }
  const goingBack = to === "fix" && job.stage !== "diagnose"
  if (station.passLine && !goingBack) {
    const firstLine = readFileSync(path.join(dir, station.writes[0]), "utf8").split("\n")[0]
    if (firstLine !== station.passLine) {
      return `"${job.stage}" did not pass (${station.writes[0]} starts with "${firstLine}")`
    }
  }
  if (to === "fix" && job.round >= factory.maxRounds) {
    return `${job.key} has used all ${factory.maxRounds} fix rounds; move it to "needs-human"`
  }
  return null
}

export function advanceJob({ key, to, reason = "", repo = REPO, now = new Date() }) {
  const job = loadJob(key, repo)
  const factory = loadFactory(job.factory, repo)
  const refusal = checkMove({ factory, job, to, dir: jobDir(key, repo) })
  if (refusal) {
    throw new JobError(refusal)
  }
  if (factory.outcomes.includes(to) && to !== "pr-open" && !reason) {
    throw new JobError(`moving to "${to}" needs --reason, so the ticket says why`)
  }
  job.history.push({ stage: to, at: now.toISOString(), ...(reason ? { reason } : {}) })
  job.stage = to
  if (to === "fix") {
    job.round += 1
  }
  saveJob(job, repo)
  return job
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

function main([command, ...args]) {
  switch (command) {
    case "create": {
      const job = createJob({ factoryName: args[0], key: args[1], title: flag(args, "--title") })
      console.log(`${job.key}: created at "${job.stage}" (${path.relative(REPO, jobDir(job.key))})`)
      return
    }
    case "advance": {
      const job = advanceJob({ key: args[0], to: args[1], reason: flag(args, "--reason") })
      console.log(`${job.key}: now at "${job.stage}"${job.stage === "fix" ? `, round ${job.round}` : ""}`)
      return
    }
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
      throw new JobError("usage: job.mjs create|advance|worktree|show|list (see the header of this file)")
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
