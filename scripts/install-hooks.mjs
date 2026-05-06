/**
 * Cross-platform install for .git/hooks/pre-commit (replaces install-hooks.sh on Windows).
 */
import { execSync } from "child_process";
import { chmodSync, copyFileSync, mkdirSync, statSync } from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
import { platform } from "os";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

/**
 * Resolve the directory that should hold hooks for this checkout.
 *
 * Only installs when `.git` is a directory (normal clone). Linked worktrees and many
 * submodule checkouts use a `.git` file (`gitdir:`), which we skip — same as the old
 * `[ -d .git ]` guard. `git rev-parse --git-path hooks` alone would succeed in those
 * cases and point at the main repo's hooks, which we must not write from here.
 *
 * Uses `git rev-parse` when available so `core.hooksPath` is respected; falls back to
 * `.git/hooks` if git is not on PATH.
 */
function resolveGitHooksDir(repoRoot) {
  const gitPath = join(repoRoot, ".git");
  let gitDir;
  try {
    gitDir = statSync(gitPath);
  } catch {
    return null;
  }
  if (!gitDir.isDirectory()) {
    return null;
  }
  try {
    const out = execSync("git rev-parse --git-path hooks", {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    if (out) {
      return resolve(repoRoot, out);
    }
  } catch {
    // git not on PATH or not a git repo despite .git directory.
  }
  return join(gitPath, "hooks");
}

const hooksDir = resolveGitHooksDir(root);
if (!hooksDir) {
  console.log("Not a git repository — skipping hook install.");
  process.exit(0);
}

const hookSrc = join(root, "scripts", "pre-commit");
const hookDst = join(hooksDir, "pre-commit");

mkdirSync(hooksDir, { recursive: true });
copyFileSync(hookSrc, hookDst);
if (platform() !== "win32") {
  chmodSync(hookDst, 0o755);
}
console.log("Installed pre-commit hook.");
