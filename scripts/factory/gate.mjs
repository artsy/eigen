#!/usr/bin/env node
// The gate: does the job's branch pass the checks its factory declares? No model runs here.
//
//   gate.mjs <KEY>     writes gate.md and gate.log to the job folder; exits 0 on PASS, 1 on FAIL
//
// It reads factory.json from the main checkout, so a job's branch cannot change its own checks.

import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { jobDir, JobError, loadFactory, loadJob, REPO } from "./job.mjs"

const TAIL_LINES = 60

const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" })

function sh(command, cwd) {
  const started = Date.now()
  const result = spawnSync("sh", ["-c", command], { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
  return {
    command,
    code: result.status ?? 1,
    output: `${result.stdout ?? ""}${result.stderr ?? ""}`,
    seconds: Math.round((Date.now() - started) / 1000),
  }
}

const quote = (file) => `'${file.replaceAll("'", `'\\''`)}'`

/** Files the branch changed against its base, as `{ status, file }`. */
export function changedFiles(worktree, base) {
  return git(worktree, "diff", "--name-status", "--no-renames", `${base}...HEAD`)
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [status, file] = line.split("\t")
      return { status, file }
    })
}

/** Puts the non-test files back to their base version, runs `check`, then restores the branch. */
function withoutTheFix({ worktree, base, files, check }) {
  const moved = []
  try {
    for (const { status, file } of files) {
      const target = path.join(worktree, file)
      if (status === "A") {
        renameSync(target, `${target}.factory-removed`)
        moved.push(target)
      } else if (status === "M") {
        writeFileSync(target, execFileSync("git", ["show", `${base}:${file}`], { cwd: worktree }))
      }
    }
    return check()
  } finally {
    for (const target of moved) {
      renameSync(`${target}.factory-removed`, target)
    }
    const modified = files.filter(({ status }) => status === "M").map(({ file }) => file)
    if (modified.length > 0) {
      git(worktree, "checkout", "HEAD", "--", ...modified)
    }
  }
}

export function runGate({ worktree, base, config, fixNotes = "" }) {
  const checks = []
  const fail = (name, detail) => checks.push({ name, ok: false, detail })
  const pass = (name, detail) => checks.push({ name, ok: true, detail })
  const logs = []

  const dirty = git(worktree, "status", "--porcelain").trim()
  if (dirty) {
    fail("Clean tree", `uncommitted changes:\n${dirty}`)
    return { ok: false, checks, log: "" }
  }
  pass("Clean tree", "nothing uncommitted")

  const changed = changedFiles(worktree, base)
  const present = changed.filter(({ status }) => status !== "D")
  if (present.length === 0) {
    fail("Changes", "the branch changes nothing")
    return { ok: false, checks, log: "" }
  }

  const outside = changed.filter(({ file }) => !config.allowedPaths.some((prefix) => file.startsWith(prefix)))
  if (outside.length > 0) {
    fail("Allowed paths", `outside ${config.allowedPaths.join(", ")}: ${outside.map(({ file }) => file).join(", ")}`)
  } else {
    pass("Allowed paths", `all ${changed.length} files under ${config.allowedPaths.join(", ")}`)
  }

  const isTest = ({ file }) => new RegExp(config.testPattern).test(file)
  const isSource = ({ file }) => new RegExp(config.sourcePattern).test(file)
  const lists = {
    "{changed}": present.filter(isSource).map(({ file }) => quote(file)),
    "{tests}": present.filter(isTest).map(({ file }) => quote(file)),
  }

  let testCommand = null
  for (const template of config.commands) {
    const placeholder = Object.keys(lists).find((key) => template.includes(key))
    if (placeholder && lists[placeholder].length === 0) {
      pass(template, "skipped: no matching files")
      continue
    }
    const command = placeholder ? template.replace(placeholder, lists[placeholder].join(" ")) : template
    if (placeholder === "{tests}") {
      testCommand = command
    }
    const result = sh(command, worktree)
    logs.push(`$ ${command}\n${result.output}`)
    const detail = `exit ${result.code} in ${result.seconds}s`
    result.code === 0 ? pass(template, detail) : fail(template, detail)
  }

  if (config.requireFailingTestWithoutFix) {
    const name = "New test fails without the fix"
    const fixFiles = changed.filter((entry) => !isTest(entry) && entry.status !== "D")
    const noTest = fixNotes.split("\n").find((line) => line.startsWith("NO-TEST:"))
    if (!testCommand && noTest) {
      pass(name, `skipped, fix.md says ${noTest}`)
    } else if (!testCommand) {
      fail(name, "the branch changes no test file, and fix.md has no NO-TEST: line saying why")
    } else if (fixFiles.length === 0) {
      fail(name, "the branch changes only tests, so there is no fix to remove")
    } else {
      const result = withoutTheFix({ worktree, base, files: fixFiles, check: () => sh(testCommand, worktree) })
      logs.push(`$ ${testCommand}   (without the fix)\n${result.output}`)
      result.code === 0
        ? fail(name, "the tests pass without the fix, so they do not cover the bug")
        : pass(name, `exit ${result.code} without the fix`)
    }
  }

  return { ok: checks.every((check) => check.ok), checks, log: logs.join("\n\n") }
}

export function report({ ok, checks, log, commit }) {
  const tail = log.trimEnd().split("\n").slice(-TAIL_LINES).join("\n")
  const rows = checks.map(({ name, ok: passed, detail }) => `- ${passed ? "PASS" : "FAIL"} \`${name}\`: ${detail}`)
  return [
    `GATE: ${ok ? "PASS" : "FAIL"}`,
    `COMMIT: ${commit}`,
    "",
    "## Checks",
    ...rows,
    "",
    `## Last ${TAIL_LINES} lines of gate.log`,
    "```",
    tail,
    "```",
    "",
  ].join("\n")
}

function main([key]) {
  if (!key) {
    throw new JobError("usage: gate.mjs <KEY>")
  }
  const job = loadJob(key)
  const factory = loadFactory(job.factory)
  if (!existsSync(job.worktree)) {
    throw new JobError(`${key} has no worktree at ${job.worktree}`)
  }
  const dir = jobDir(key)
  const fixNotes = existsSync(path.join(dir, "fix.md")) ? readFileSync(path.join(dir, "fix.md"), "utf8") : ""
  const result = runGate({
    worktree: job.worktree,
    base: `origin/${factory.baseBranch}`,
    config: factory.gate,
    fixNotes,
  })
  const commit = git(job.worktree, "rev-parse", "HEAD").trim()
  writeFileSync(path.join(dir, "gate.log"), result.log)
  writeFileSync(path.join(dir, "gate.md"), report({ ...result, commit }))
  const failed = result.checks.filter((check) => !check.ok).map((check) => check.name)
  console.log(`GATE: ${result.ok ? "PASS" : `FAIL (${failed.join("; ")})`}`)
  process.exit(result.ok ? 0 : 1)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2))
  } catch (error) {
    if (!(error instanceof JobError)) {
      throw error
    }
    console.error(`gate: ${error.message}`)
    process.exit(2)
  }
}
