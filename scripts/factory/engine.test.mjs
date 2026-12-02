// Results, approval stops and the tier loop, on a small made-up factory.
// Run with: node --test scripts/factory/engine.test.mjs
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { beforeEach, test } from "node:test"
import { advanceJob, applyResult, approveJob, createJob, jobDir, loadJob, nextStep } from "./job.mjs"

const FACTORY = {
  name: "mini",
  start: "intake",
  branchPrefix: "feat/",
  worktreeRoot: "../wt",
  maxRounds: 2,
  fixStation: "build",
  stations: {
    intake: {
      model: "opus",
      prompt: "stations/intake.md",
      writes: ["intake.md"],
      next: ["review-spec"],
      results: { "DECISION: ACCEPT": "review-spec", "DECISION: REJECT": "rejected" },
    },
    "review-spec": { approval: true, shows: ["intake.md"], writes: [], next: ["plan"] },
    plan: {
      model: "opus",
      prompt: "stations/plan.md",
      writes: ["plan.md", "plan.json"],
      next: ["build"],
      results: { "PLAN: READY": "build" },
    },
    build: {
      model: "@tier",
      prompt: "stations/build.md",
      writes: ["build.md"],
      next: ["gate"],
      results: { "STATUS: READY": "gate" },
    },
    gate: {
      script: "scripts/factory/gate.mjs",
      writes: ["gate.md"],
      passLine: "GATE: PASS",
      next: ["qa", "build"],
      results: { "GATE: PASS": "qa", "GATE: FAIL": "build" },
    },
    qa: {
      model: "sonnet",
      prompt: "stations/qa.md",
      writes: ["qa.md"],
      next: ["@next-tier", "build"],
      results: { "RESULT: OK": "@next-tier", "RESULT: BROKEN": "build" },
    },
    final: {
      model: "sonnet",
      prompt: "stations/final.md",
      writes: ["final.md"],
      next: ["pr-open"],
      results: { "PR:": "pr-open" },
    },
  },
  tiers: { stations: ["build", "gate", "qa"], planFile: "plan.json", after: "final" },
  outcomes: ["rejected", "needs-human", "pr-open"],
  stopsFrom: { intake: ["rejected"], "*": ["needs-human"] },
}

const KEY = "ONYX-1"
let repo

const write = (file, content) => {
  const target = path.join(jobDir(KEY, repo), file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, content)
}
const result = () => applyResult({ key: KEY, repo })
const stage = () => loadJob(KEY, repo).stage

beforeEach(() => {
  repo = mkdtempSync(path.join(tmpdir(), "engine-"))
  mkdirSync(path.join(repo, ".claude/factories/mini"), { recursive: true })
  writeFileSync(path.join(repo, ".claude/factories/mini/factory.json"), JSON.stringify(FACTORY))
  createJob({ factoryName: "mini", key: KEY, repo })
})

const toFirstTier = (tiers = [{ name: "data", model: "opus" }, { name: "polish", model: "sonnet" }]) => {
  write("intake.md", "DECISION: ACCEPT\n")
  result()
  approveJob({ key: KEY, repo })
  write("plan.md", "PLAN: READY\n")
  write("plan.json", JSON.stringify({ tiers }))
  result()
}
const passTier = (tier) => {
  write(`tiers/${tier}/build.md`, "STATUS: READY\n")
  result()
  write(`tiers/${tier}/gate.md`, "GATE: PASS\n")
  result()
  write(`tiers/${tier}/qa.md`, "RESULT: OK\n")
  return result()
}

test("a station's first line picks the move", () => {
  write("intake.md", "DECISION: ACCEPT\n")
  assert.equal(result().stage, "review-spec")
})

test("a stop taken from a result records why", () => {
  write("intake.md", "DECISION: REJECT\n")
  const job = result()
  assert.equal(job.stage, "rejected")
  assert.match(job.history.at(-1).reason, /DECISION: REJECT/)
})

test("a first line the factory does not know is refused", () => {
  write("intake.md", "DECISION: MAYBE\n")
  assert.throws(result, /does not say what "DECISION: MAYBE" means/)
})

test("an approval stop only opens for approveJob", () => {
  write("intake.md", "DECISION: ACCEPT\n")
  result()
  assert.throws(result, /waiting for a person/)
  assert.throws(() => advanceJob({ key: KEY, to: "plan", repo }), /waiting for a person/)
  const job = approveJob({ key: KEY, note: "ship it", repo })
  assert.equal(job.stage, "plan")
  assert.equal(job.approvals["review-spec"].note, "ship it")
})

test("approveJob refuses a stage that is not an approval stop", () => {
  assert.throws(() => approveJob({ key: KEY, repo }), /"intake" is not an approval stop/)
})

test("the tier stations repeat once per tier in the plan, each with its own files", () => {
  toFirstTier()
  assert.deepEqual([stage(), loadJob(KEY, repo).tier, loadJob(KEY, repo).tiers], ["build", 1, 2])
  const second = passTier(1)
  assert.deepEqual([second.stage, second.tier, second.round], ["build", 2, 1])
  assert.throws(result, /has not written build.md/, "tier 1's build.md does not count for tier 2")
  assert.equal(passTier(2).stage, "final")
})

test("a plan with no tiers cannot start the build", () => {
  write("intake.md", "DECISION: ACCEPT\n")
  result()
  approveJob({ key: KEY, repo })
  write("plan.md", "PLAN: READY\n")
  write("plan.json", JSON.stringify({ tiers: [] }))
  assert.throws(result, /plan.json lists no tiers/)
})

test("fix rounds are counted per tier, and the last one hands the job to a person", () => {
  toFirstTier()
  write("tiers/1/build.md", "STATUS: READY\n")
  result()
  write("tiers/1/gate.md", "GATE: FAIL\n")
  assert.equal(result().round, 2)
  result()
  const job = result()
  assert.equal(job.stage, "needs-human")
  assert.match(job.history.at(-1).reason, /used all 2 fix rounds/)
})

test("nextStep says what to run: an agent, a script, an approval, or nothing", () => {
  assert.deepEqual(nextStep({ key: KEY, repo }), {
    stage: "intake",
    kind: "agent",
    model: "opus",
    prompt: ".claude/factories/mini/stations/intake.md",
    files: ".",
  })
  write("intake.md", "DECISION: ACCEPT\n")
  result()
  assert.deepEqual(nextStep({ key: KEY, repo }), { stage: "review-spec", kind: "approval", shows: ["intake.md"] })
  approveJob({ key: KEY, repo })
  write("plan.md", "PLAN: READY\n")
  write("plan.json", JSON.stringify({ tiers: [{ name: "data", model: "haiku" }] }))
  result()
  const build = nextStep({ key: KEY, repo })
  assert.deepEqual([build.kind, build.model, build.files, build.tier], ["agent", "haiku", "tiers/1", "1 of 1: data"])
  write("tiers/1/build.md", "STATUS: READY\n")
  result()
  assert.deepEqual(nextStep({ key: KEY, repo }).script, "scripts/factory/gate.mjs")
  advanceJob({ key: KEY, to: "needs-human", reason: "stop", repo })
  assert.equal(nextStep({ key: KEY, repo }).kind, "done")
})

test("nextStep tells a fix round what to read", () => {
  toFirstTier()
  write("tiers/1/build.md", "STATUS: READY\n")
  result()
  write("tiers/1/gate.md", "GATE: FAIL\n")
  result()
  assert.equal(nextStep({ key: KEY, repo }).note, 'Round 2: read gate.md from the "gate" station.')
})
