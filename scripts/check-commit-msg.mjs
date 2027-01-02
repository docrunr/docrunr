#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const GITMOJI_RE = /^(:[a-z0-9_+-]+:)\s+(.+)$/;

const EXAMPLE = ":bug: Handle invalid job payloads in worker";
const MERGE_RE = /^Merge (?:branch |pull request #\d+ |remote-tracking branch )/;
const REVERT_RE = /^Revert "/;
const RELEASE_RE = /^Release v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const FIXUP_RE = /^(?:fixup|squash)! /;
const FORBIDDEN = [
  { label: "Co-authored-by trailers", re: /^Co-authored-by:/im },
  { label: "Signed-off-by trailers", re: /^Signed-off-by:/im },
  {
    label: "tool signatures (a line starting with Generated with or Made with)",
    re: /^(?:Generated with|Made with)/im,
  },
];

function git(...args) {
  return execFileSync("git", args, { cwd: REPO_ROOT, encoding: "utf8" }).trim();
}

function hint(reason) {
  return `${reason}\n\nExample:\n  ${EXAMPLE}\n\nSkip the hook with \`git commit --no-verify\` or \`SKIP_COMMIT_CHECK=1 git commit …\`.\n\nMerge commits, Revert "...", Release vX.Y.Z, and fixup!/squash! commits are allowed.`;
}

function firstLine(message) {
  return message.split(/\r?\n/, 1)[0] ?? "";
}

function stripGitComments(message) {
  const lines = [];
  for (const line of message.split(/\r?\n/)) {
    if (line.startsWith("# ------------------------ >8 ------------------------")) break;
    if (line.startsWith("#")) continue;
    lines.push(line);
  }
  return lines.join("\n").trim();
}

function isExemptSubject(subject) {
  return (
    MERGE_RE.test(subject) ||
    REVERT_RE.test(subject) ||
    RELEASE_RE.test(subject) ||
    FIXUP_RE.test(subject)
  );
}

function forbiddenReason(message) {
  for (const rule of FORBIDDEN) {
    if (rule.re.test(message)) return `Commit messages must not include ${rule.label}.`;
  }
  return null;
}

/**
 * @returns {string | null} Error text, or null when the message is allowed.
 */
export function validateCommitMessage(raw) {
  const message = stripGitComments(raw);
  if (!message) return hint("Commit message is empty.");
  const subject = firstLine(message);
  if (isExemptSubject(subject)) return null;
  const forbidden = forbiddenReason(message);
  if (forbidden) return hint(forbidden);
  const match = subject.match(GITMOJI_RE);
  if (!match) {
    return hint(
      "Subject must start with a gitmoji shortcode (for example :bug:), then a space and a capitalised English subject. Conventional Commits (feat:, fix(scope):) and Unicode emoji are not allowed.",
    );
  }
  if (!/^[A-Z]/.test(match[2])) {
    return hint(
      "The English subject after the gitmoji shortcode must start with a capital letter.",
    );
  }
  return null;
}

/**
 * @param {string} range Git revision range (`base..head`)
 * @param {{ gitLog?: (range: string) => string }} [deps]
 * @returns {{ hash: string; subject: string; error: string }[]}
 */
export function checkCommitRange(range, deps = {}) {
  const log =
    deps.gitLog ?? ((revRange) => git("log", "--format=%h%x1f%B%x1e", "--reverse", revRange));
  const raw = log(range);
  if (!raw) return [];
  const failures = [];
  for (const entry of raw.split("\x1e")) {
    const trimmed = entry.trim();
    if (!trimmed) continue;
    const sep = trimmed.indexOf("\x1f");
    const hash = sep === -1 ? "" : trimmed.slice(0, sep);
    const message = sep === -1 ? trimmed : trimmed.slice(sep + 1);
    const error = validateCommitMessage(message);
    if (error) failures.push({ hash, subject: firstLine(message), error });
  }
  return failures;
}

/**
 * @param {{ hash: string; subject: string }[]} failures
 * @returns {string}
 */
export function formatCommitCheckSummary(failures) {
  if (failures.length === 0) {
    return "All commits in this pull request match the gitmoji convention.\n";
  }
  const rows = failures.map((failure) => `- \`${failure.hash}\` ${failure.subject}`);
  return [
    "These commits do not match the gitmoji convention. This job is informational and is not a required check.",
    "",
    ...rows,
    "",
  ].join("\n");
}

/**
 * Point this worktree/clone at `.githooks` without touching sibling worktrees when possible.
 * @param {{ git?: typeof git }} [deps]
 */
export function installGitHooks(deps = {}) {
  const runGit = deps.git ?? git;
  try {
    runGit("rev-parse", "--is-inside-work-tree");
  } catch {
    return;
  }
  const common = runGit("rev-parse", "--git-common-dir");
  const gitDir = runGit("rev-parse", "--git-dir");
  if (common !== gitDir) {
    runGit("config", "extensions.worktreeConfig", "true");
    runGit("config", "--worktree", "core.hooksPath", ".githooks");
    return;
  }
  runGit("config", "core.hooksPath", ".githooks");
}

function usage() {
  return "Usage: node scripts/check-commit-msg.mjs <commit-msg-file> | --range <base..head> | --install";
}

function runRangeCheck(range, deps, error) {
  if (!range) {
    error(usage());
    return 2;
  }
  const failures = checkCommitRange(range, deps);
  const summaryPath = deps.summaryPath ?? process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) appendFileSync(summaryPath, formatCommitCheckSummary(failures));
  const inActions = deps.githubActions ?? process.env.GITHUB_ACTIONS === "true";
  for (const failure of failures) {
    if (inActions) {
      error(`::warning title=Commit message convention::${failure.hash} ${failure.subject}`);
    }
    error(`${failure.hash}\n${failure.error}`);
  }
  return failures.length === 0 ? 0 : 1;
}

/**
 * @param {string[]} argv
 * @param {{ readFile?: typeof readFileSync; gitLog?: (range: string) => string; git?: typeof git; error?: (msg: string) => void; summaryPath?: string; githubActions?: boolean }} [deps]
 * @returns {number} Process exit code
 */
export function run(argv, deps = {}) {
  const error = deps.error ?? ((msg) => console.error(msg));
  const [command, value] = argv;
  if (command === "--install") {
    installGitHooks(deps);
    return 0;
  }
  if (command === "--range") {
    return runRangeCheck(value, deps, error);
  }
  if (!command || command.startsWith("-")) {
    error(usage());
    return 2;
  }
  const readFile = deps.readFile ?? readFileSync;
  const errorText = validateCommitMessage(readFile(command, "utf8"));
  if (errorText) {
    error(errorText);
    return 1;
  }
  return 0;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  process.exitCode = run(process.argv.slice(2));
}
