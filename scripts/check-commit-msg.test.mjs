import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, test } from "node:test";
import {
  checkCommitRange,
  formatCommitCheckSummary,
  installGitHooks,
  run,
  validateCommitMessage,
} from "./check-commit-msg.mjs";

function isOk(message) {
  assert.equal(validateCommitMessage(message), null);
}

function isRejected(message, expected) {
  const err = validateCommitMessage(message);
  assert.notEqual(err, null);
  assert.match(err, new RegExp(expected, "i"));
}

describe("validateCommitMessage", () => {
  test("accepts gitmoji shortcodes followed by a capitalised English subject", () => {
    isOk(":sparkles: Improve markdown chunk heading retention");
    isOk(":bug: Handle invalid job payloads in worker");
    isOk(":rocket: Release v0.5.1");
    isOk(":memo: Clarify release flow\n\nExplains why release tags run from main.");
    isOk(":twisted_rightwards_arrows: Merge release fixes");
  });

  test("rejects Conventional Commits, plain subjects, and Unicode emoji", () => {
    isRejected("fix(worker): handle invalid job payloads", "gitmoji shortcode");
    isRejected("feat(core): improve markdown chunk heading retention", "gitmoji shortcode");
    isRejected("Handle invalid job payloads", "gitmoji shortcode");
    isRejected("✨ Improve markdown chunk heading retention", "gitmoji shortcode");
    isRejected("🚀 Release v0.5.0", "gitmoji shortcode");
  });

  test("requires a capitalised subject after the gitmoji shortcode", () => {
    isRejected(":bug: handle invalid job payloads", "capital letter");
  });

  test("rejects forbidden trailers and tool signatures", () => {
    isRejected(":bug: Fix parser\n\nCo-authored-by: Bot <bot@example.com>", "Co-authored-by");
    isRejected(":bug: Fix parser\n\nSigned-off-by: Someone <s@example.com>", "Signed-off-by");
    isRejected(":bug: Fix parser\n\nGenerated with AI", "tool signatures");
  });

  test("allows exempt subjects", () => {
    isOk("Merge branch 'ci/gitmoji-commit-check' into main");
    isOk("Merge pull request #76 from docrunr/chore/deps-update");
    isOk('Revert ":bug: Handle invalid job payloads"');
    isOk("Release v0.5.1");
    isOk("fixup! :bug: Handle invalid job payloads");
    isOk("squash! :bug: Handle invalid job payloads");
  });

  test("ignores git comment lines in a commit-msg file", () => {
    isOk(":bug: Handle invalid job payloads\n# Please enter the commit message");
  });
});

describe("checkCommitRange and summary", () => {
  test("reports failing commits in a range", () => {
    const raw = [
      "abc1234\x1f:sparkles: Add commit check\x1e",
      "def5678\x1ffix(worker): old style\x1e",
    ].join("");
    const failures = checkCommitRange("main..HEAD", { gitLog: () => raw });
    assert.equal(failures.length, 1);
    assert.equal(failures[0].hash, "def5678");
    assert.match(failures[0].error, /gitmoji shortcode/i);
    assert.match(formatCommitCheckSummary([]), /match the gitmoji convention/);
    assert.match(formatCommitCheckSummary(failures), /def5678/);
  });
});

describe("installGitHooks", () => {
  test("configures core.hooksPath for standard repo and linked worktrees", () => {
    const standardCalls = [];
    installGitHooks({
      git: (...args) => {
        standardCalls.push(args);
        if (args[0] === "rev-parse" && args[1] === "--git-common-dir") return ".git";
        if (args[0] === "rev-parse" && args[1] === "--git-dir") return ".git";
        return "true";
      },
    });
    assert.deepEqual(standardCalls.at(-1), ["config", "core.hooksPath", ".githooks"]);

    const worktreeCalls = [];
    installGitHooks({
      git: (...args) => {
        worktreeCalls.push(args);
        if (args[0] === "rev-parse" && args[1] === "--git-common-dir") return "/repo/.git";
        if (args[0] === "rev-parse" && args[1] === "--git-dir") return "/repo/.git/worktrees/wt";
        return "true";
      },
    });
    assert.deepEqual(worktreeCalls.at(-1), [
      "config",
      "--worktree",
      "core.hooksPath",
      ".githooks",
    ]);
  });
});

describe("run and commit-msg hook", () => {
  test("validates file and honors SKIP_COMMIT_CHECK=1", () => {
    const dir = mkdtempSync(join(tmpdir(), "docrunr-commit-msg-"));
    const file = join(dir, "COMMIT_EDITMSG");
    try {
      writeFileSync(file, "fix(worker): invalid\n", "utf8");
      const errors = [];
      assert.equal(run([file], { error: (m) => errors.push(m) }), 1);
      assert.match(errors.at(-1), /gitmoji shortcode/i);

      const blocked = spawnSync("sh", [".githooks/commit-msg", file], { encoding: "utf8" });
      assert.equal(blocked.status, 1);
      assert.match(blocked.stderr, /gitmoji shortcode/i);

      const skipped = spawnSync("sh", [".githooks/commit-msg", file], {
        encoding: "utf8",
        env: { ...process.env, SKIP_COMMIT_CHECK: "1" },
      });
      assert.equal(skipped.status, 0);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
