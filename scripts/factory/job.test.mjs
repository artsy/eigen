// Run with: node --test scripts/factory/job.test.mjs
import assert from "node:assert/strict"
import { cpSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { beforeEach, test } from "node:test"
import { advanceJob, applyResult, createJob, jobDir, loadJob, nextStep, REPO } from "./job.mjs"

let repo

const write = (key, file, content = "x") => writeFileSync(path.join(jobDir(key, repo), file), content)

beforeEach(() => {
  repo = mkdtempSync(path.join(tmpdir(), "factory-"))
  cpSync(path.join(REPO, ".claude/factories"), path.join(repo, ".claude/factories"), { recursive: true })
})

const toGate = (key) => {
  createJob({ factoryName: "bug-fix", key, repo })
  write(key, "intake.md")
  advanceJob({ key, to: "reproduce", repo })
  for (const file of ["reproduce.md", "repro.ad", "before.mp4"]) {
    write(key, file)
  }
  advanceJob({ key, to: "diagnose", repo })
  write(key, "diagnosis.md")
  advanceJob({ key, to: "fix", repo })
  write(key, "fix.md")
  advanceJob({ key, to: "gate", repo })
}

test("a new job starts at intake on its own branch", () => {
  const job = createJob({ factoryName: "bug-fix", key: "PBRW-1", repo })
  assert.equal(job.stage, "intake")
  assert.equal(job.branch, "fix/PBRW-1")
})

test("refuses a key that is not a ticket key, and a second job for the same ticket", () => {
  assert.throws(() => createJob({ factoryName: "bug-fix", key: "../etc", repo }), /not a ticket key/)
  createJob({ factoryName: "bug-fix", key: "PBRW-1", repo })
  assert.throws(() => createJob({ factoryName: "bug-fix", key: "PBRW-1", repo }), /already has a job/)
})

test("refuses to leave a station that has not written its files", () => {
  createJob({ factoryName: "bug-fix", key: "PBRW-1", repo })
  assert.throws(() => advanceJob({ key: "PBRW-1", to: "reproduce", repo }), /has not written intake.md/)
})

test("refuses to skip a station", () => {
  createJob({ factoryName: "bug-fix", key: "PBRW-1", repo })
  write("PBRW-1", "intake.md")
  assert.throws(() => advanceJob({ key: "PBRW-1", to: "fix", repo }), /cannot move to "fix"/)
})

test("a failed gate cannot reach verify, and can go back to fix", () => {
  toGate("PBRW-1")
  write("PBRW-1", "gate.md", "GATE: FAIL\n")
  assert.throws(() => advanceJob({ key: "PBRW-1", to: "verify", repo }), /did not pass/)
  assert.equal(advanceJob({ key: "PBRW-1", to: "fix", repo }).round, 2)
})

test("a passed gate reaches verify", () => {
  toGate("PBRW-1")
  write("PBRW-1", "gate.md", "GATE: PASS\n")
  assert.equal(advanceJob({ key: "PBRW-1", to: "verify", repo }).stage, "verify")
})

test("stops fixing after the last round", () => {
  toGate("PBRW-1")
  write("PBRW-1", "gate.md", "GATE: FAIL\n")
  advanceJob({ key: "PBRW-1", to: "fix", repo })
  advanceJob({ key: "PBRW-1", to: "gate", repo })
  advanceJob({ key: "PBRW-1", to: "fix", repo })
  advanceJob({ key: "PBRW-1", to: "gate", repo })
  assert.throws(() => advanceJob({ key: "PBRW-1", to: "fix", repo }), /used all 3 fix rounds/)
})

test("a stop needs a reason and ends the job", () => {
  createJob({ factoryName: "bug-fix", key: "PBRW-1", repo })
  assert.throws(() => advanceJob({ key: "PBRW-1", to: "rejected", repo }), /needs --reason/)
  advanceJob({ key: "PBRW-1", to: "rejected", reason: "not eigen", repo })
  assert.equal(loadJob("PBRW-1", repo).history.at(-1).reason, "not eigen")
  assert.throws(() => advanceJob({ key: "PBRW-1", to: "reproduce", repo }), /cannot move again/)
})

test("already-fixed is only reachable from reproduce", () => {
  createJob({ factoryName: "bug-fix", key: "PBRW-1", repo })
  assert.throws(
    () => advanceJob({ key: "PBRW-1", to: "already-fixed", reason: "x", repo }),
    /cannot move to "already-fixed"/
  )
})

test("the bug-fix line runs from first lines alone, including a failed gate", () => {
  const key = "PBRW-9"
  createJob({ factoryName: "bug-fix", key, repo })
  const step = (files, expected) => {
    for (const [file, content] of Object.entries(files)) {
      write(key, file, content)
    }
    assert.equal(applyResult({ key, repo }).stage, expected)
  }
  step({ "intake.md": "DECISION: ACCEPT\n" }, "reproduce")
  assert.match(nextStep({ key, repo }).before, /job\.mjs worktree PBRW-9/)
  step({ "reproduce.md": "RESULT: REPRODUCED\n", "repro.ad": "x", "before.mp4": "x" }, "diagnose")
  step({ "diagnosis.md": "VERDICT: FIX\n" }, "fix")
  step({ "fix.md": "STATUS: READY\n" }, "gate")
  step({ "gate.md": "GATE: FAIL\n" }, "fix")
  assert.match(nextStep({ key, repo }).note, /Round 2: read gate.md/)
  step({}, "gate")
  step({ "gate.md": "GATE: PASS\n" }, "verify")
  step({ "verify.md": "RESULT: FIXED\n", "after.mp4": "x" }, "signoff")
  step({ "review.md": "VERDICT: PASS\n" }, "pr")
  step({ "pr.md": "PR: https://example.test/1\n" }, "pr-open")
})

test("a bug that is already fixed ends the job with the reason", () => {
  const key = "PBRW-8"
  createJob({ factoryName: "bug-fix", key, repo })
  write(key, "intake.md", "DECISION: ACCEPT\n")
  applyResult({ key, repo })
  write(key, "reproduce.md", "RESULT: ALREADY-FIXED\n")
  const job = applyResult({ key, repo })
  assert.equal(job.stage, "already-fixed")
  assert.match(job.history.at(-1).reason, /ALREADY-FIXED \(see reproduce.md\)/)
})
