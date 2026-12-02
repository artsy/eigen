// Run with: node --test scripts/factory/gate.test.mjs
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { beforeEach, test } from "node:test"
import { runGate } from "./gate.mjs"

const config = {
  // Plain `node`, because a `node --test` started inside this test run always exits 0
  commands: ["node --check {changed}", "node {tests}"],
  testPattern: "\\.test\\.mjs$",
  sourcePattern: "\\.mjs$",
  requireFailingTestWithoutFix: true,
  allowedPaths: ["src/"],
}

let worktree
const git = (...args) => execFileSync("git", args, { cwd: worktree, encoding: "utf8" })
const write = (file, content) => {
  mkdirSync(path.dirname(path.join(worktree, file)), { recursive: true })
  writeFileSync(path.join(worktree, file), content)
}
const commit = (message) => {
  git("add", "-A")
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", message)
}
const check = (result, name) => result.checks.find((entry) => entry.name === name)

const BROKEN = "export const add = (a, b) => a - b\n"
const FIXED = "export const add = (a, b) => a + b\n"
const TEST = `import assert from "node:assert/strict"
import { add } from "./add.mjs"
assert.equal(add(2, 2), 4)
`

beforeEach(() => {
  worktree = mkdtempSync(path.join(tmpdir(), "gate-"))
  git("init", "-q", "-b", "main")
  write("src/add.mjs", BROKEN)
  commit("base")
  git("checkout", "-q", "-b", "fix")
})

const gate = (fixNotes) => runGate({ worktree, base: "main", config, fixNotes })

test("passes a fix whose new test fails without it", () => {
  write("src/add.mjs", FIXED)
  write("src/add.test.mjs", TEST)
  commit("fix")
  const result = gate()
  assert.equal(result.ok, true, JSON.stringify(result.checks))
  assert.equal(git("status", "--porcelain"), "", "the worktree is restored")
  assert.equal(git("show", "HEAD:src/add.mjs"), FIXED)
})

test("fails a test that passes without the fix", () => {
  write("src/add.mjs", FIXED)
  write("src/add.test.mjs", TEST.replace("add(2, 2), 4", "add(0, 0), 0"))
  commit("fix")
  const result = gate()
  assert.equal(result.ok, false)
  assert.match(check(result, "New test fails without the fix").detail, /do not cover the bug/)
})

test("fails a fix with no test, unless fix.md says why", () => {
  write("src/add.mjs", FIXED)
  commit("fix")
  assert.equal(gate().ok, false)
  assert.equal(gate("NO-TEST: spacing only, nothing to assert").ok, true)
})

test("fails a change outside the allowed paths", () => {
  write("src/add.mjs", FIXED)
  write("src/add.test.mjs", TEST)
  write("package.json", "{}\n")
  commit("fix")
  const result = gate()
  assert.equal(result.ok, false)
  assert.match(check(result, "Allowed paths").detail, /package\.json/)
})

test("fails an uncommitted tree and a failing command", () => {
  write("src/add.mjs", "export const add = (\n")
  write("src/add.test.mjs", TEST)
  commit("broken")
  assert.equal(check(gate(), "node --check {changed}").ok, false)
  write("src/extra.mjs", "")
  assert.match(check(gate(), "Clean tree").detail, /extra\.mjs/)
})
