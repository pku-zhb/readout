#!/usr/bin/env bun
/**
 * Deploy a committed, pushed ib-deck commit:
 *   1. refuse dirty trees or unpushed HEAD
 *   2. build + test (bun run check)
 *   3. snapshot to ../../releases/ib-deck/<full-hash>/{plugin,skill}
 *   4. install the plugin into the vault and the Doctor + strict docs into the obsidian-slides skill
 *   5. reload the plugin in Obsidian when it is running
 *
 * The skill's SKILL.md and authoring/ folder are user-owned and never touched.
 * Rollback: rerun with IBDECK_RELEASE=<hash> to reinstall an existing release snapshot.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const releasesRoot = resolve(root, "../../releases/ib-deck");
const vaultRoot = process.env.IBDECK_VAULT || join(homedir(), "Harbor Drive");
const vaultName = process.env.IBDECK_VAULT_NAME || "Harbor Drive";
const pluginDir = join(vaultRoot, ".obsidian/plugins/ib-deck");
const skillDir = process.env.IBDECK_SKILL_DIR || join(vaultRoot, "07 Codex/skills/obsidian-slides");

const PLUGIN_FILES = ["main.js", "manifest.json", "styles.css", "plotly.min.js"];

const git = (...a: string[]) => execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim();
const run = (cmd: string, a: string[]) => execFileSync(cmd, a, { cwd: root, stdio: "inherit" });

function copyTree(src: string, dst: string): void {
  mkdirSync(dst, { recursive: true });
  for (const name of readdirSync(src)) {
    const s = join(src, name);
    const d = join(dst, name);
    if (statSync(s).isDirectory()) copyTree(s, d);
    else {
      copyFileSync(s, d);
      chmodSync(d, statSync(s).mode);
    }
  }
}

let hash = process.env.IBDECK_RELEASE;
if (!hash) {
  if (git("status", "--porcelain")) throw new Error("Working tree is dirty; commit first.");
  git("fetch", "--quiet");
  hash = git("rev-parse", "HEAD");
  const upstream = git("rev-parse", "@{u}");
  if (hash !== upstream) throw new Error(`HEAD ${hash} is not pushed (upstream ${upstream}).`);

  run("bun", ["run", "check"]);

  const rel = join(releasesRoot, hash);
  mkdirSync(join(rel, "plugin"), { recursive: true });
  for (const f of PLUGIN_FILES) copyFileSync(join(root, f), join(rel, "plugin", f));
  copyTree(join(root, "dist/skill"), join(rel, "skill"));
  console.log(`Release snapshot: ${rel}`);
}

const rel = join(releasesRoot, hash);
if (!existsSync(join(rel, "plugin")) || !existsSync(join(rel, "skill"))) {
  throw new Error(`Release ${rel} is missing plugin/ or skill/.`);
}

if (!existsSync(join(vaultRoot, ".obsidian"))) throw new Error(`Vault not found: ${vaultRoot}`);
mkdirSync(pluginDir, { recursive: true });
for (const f of PLUGIN_FILES) copyFileSync(join(rel, "plugin", f), join(pluginDir, f));
console.log(`Plugin installed: ${pluginDir}`);

copyTree(join(rel, "skill"), skillDir);
console.log(`Skill Doctor + references installed: ${skillDir}`);

try {
  execFileSync("pgrep", ["-x", "Obsidian"], { stdio: "ignore" });
  execFileSync("obsidian-safe", ["plugin:reload", "id=ib-deck", `vault=${vaultName}`], { stdio: "inherit" });
} catch {
  console.log("Obsidian not running or reload failed; the plugin loads on next start.");
}

console.log(`Deployed ib-deck ${hash.slice(0, 12)}`);
