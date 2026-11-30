#!/usr/bin/env bun
/**
 * Deploy a committed, pushed readout commit (standalone CLI + skill only; Obsidian plugin archived):
 *   1. refuse dirty trees or unpushed HEAD
 *   2. build + test (bun run check)
 *   3. snapshot to ../../releases/readout/<full-hash>/skill
 *   4. install the skill (SKILL.md, Doctor, assets, references) into the readout skill folder
 *
 * Rollback: rerun with READOUT_RELEASE=<hash> to reinstall an existing release snapshot.
 */
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const releasesRoot = resolve(root, "../../releases/readout");
const vaultRoot = process.env.READOUT_VAULT || join(homedir(), "Harbor Drive");
const skillDir = process.env.READOUT_SKILL_DIR || join(vaultRoot, "07 Codex/skills/readout");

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
