#!/usr/bin/env bun
/**
 * Deploy a committed, pushed readout commit (standalone CLI + skill bundle):
 *   1. refuse dirty trees or unpushed HEAD
 *   2. build + test (bun run check)
 *   3. optionally snapshot to READOUT_RELEASES_DIR/<full-hash>/skill
 *   4. install SKILL.md, Doctor, chart assets, and references into READOUT_SKILL_DIR
 *
 * Usage:
 *   READOUT_SKILL_DIR=/path/to/skills/readout bun run deploy
 * Rollback (when READOUT_RELEASES_DIR is set):
 *   READOUT_SKILL_DIR=/path/to/skills/readout READOUT_RELEASE=<hash> bun scripts/deploy.ts
 */
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const releasesRoot = process.env.READOUT_RELEASES_DIR ? resolve(process.env.READOUT_RELEASES_DIR) : resolve(root, "../../releases/readout");
const skillDir = process.env.READOUT_SKILL_DIR ? resolve(process.env.READOUT_SKILL_DIR) : "";
if (!skillDir) {
  console.error("Set READOUT_SKILL_DIR=/path/to/skills/readout before running deploy.");
  process.exit(2);
}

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

let hash = process.env.READOUT_RELEASE;
if (!hash) {
  if (git("status", "--porcelain")) throw new Error("Working tree is dirty; commit first.");
  git("fetch", "--quiet");
  hash = git("rev-parse", "HEAD");
  const upstream = git("rev-parse", "@{u}");
  if (hash !== upstream) throw new Error(`HEAD ${hash} is not pushed (upstream ${upstream}).`);

  run("bun", ["run", "check"]);

  const rel = join(releasesRoot, hash);
  mkdirSync(join(rel, "skill"), { recursive: true });
  copyTree(join(root, "dist/skill"), join(rel, "skill"));
  console.log(`Release snapshot: ${rel}`);
}

const rel = join(releasesRoot, hash);
if (!existsSync(join(rel, "skill"))) {
  throw new Error(`Release ${rel} is missing skill/.`);
}

copyTree(join(rel, "skill"), skillDir);
rmSync(join(skillDir, "authoring"), { recursive: true, force: true });
console.log(`Skill (SKILL.md, Doctor, assets, references) installed: ${skillDir}`);
console.log(`Deployed readout ${hash.slice(0, 12)}`);
