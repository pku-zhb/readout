#!/usr/bin/env bun
/**
 * Build everything a release needs:
 *   main.js, styles.css, manifest.json, plotly.min.js   -> Obsidian plugin
 *   dist/skill/scripts/doctor.js                        -> bundled CLI Doctor
 *   dist/skill/references/{plugin.md, dsl.md}           -> strict docs for the obsidian-slides skill
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
process.chdir(root);

function gitBuildId(): string {
  try {
    const hash = execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { encoding: "utf8" }).trim();
    const dirty = execFileSync("git", ["status", "--porcelain"], { encoding: "utf8" }).trim().length > 0;
    return dirty ? `${hash}-dirty` : hash;
  } catch {
    return "unknown";
  }
}

const buildId = process.env.IBDECK_BUILD_ID || gitBuildId();
const define = { __IBDECK_BUILD__: JSON.stringify(buildId) };

async function bundle(opts: Parameters<typeof Bun.build>[0], label: string) {
  const result = await Bun.build(opts);
  if (!result.success) {
    console.error(`Build failed (${label}):`, result.logs);
    process.exit(1);
  }
}

// 1. Obsidian plugin
await bundle(
  {
    entrypoints: [resolve("src/main.ts")],
    outdir: root,
    naming: "main.js",
    format: "cjs",
    target: "node",
    external: ["obsidian", "electron", "@codemirror/*"],
    minify: false,
    define,
  },
  "plugin"
);
copyFileSync(resolve("node_modules/plotly.js-dist-min/plotly.min.js"), resolve("plotly.min.js"));

// 2. Doctor + strict skill docs
rmSync(resolve("dist"), { recursive: true, force: true });
mkdirSync(resolve("dist/skill/scripts"), { recursive: true });
mkdirSync(resolve("dist/skill/references"), { recursive: true });
await bundle(
  {
    entrypoints: [resolve("cli/doctor.ts")],
    outdir: resolve("dist/skill/scripts"),
    naming: "doctor.js",
    target: "bun",
    minify: false,
    define,
  },
  "doctor"
);
writeFileSync(
  resolve("dist/skill/scripts/doctor"),
  '#!/usr/bin/env bash\nexec bun "$(cd "$(dirname "$0")" && pwd)/doctor.js" "$@"\n',
  { mode: 0o755 }
);

const { renderComponentReference } = await import("../src/core/reference.ts");
const banner = (src: string) =>
  `<!-- Generated from ib-deck ${buildId} (${src}). Do not edit this copy; change the ib-deck repo and redeploy. -->\n\n`;
writeFileSync(
  resolve("dist/skill/references/plugin.md"),
  banner("docs/plugin.md") + readFileSync(resolve("docs/plugin.md"), "utf8")
);
writeFileSync(
  resolve("dist/skill/references/dsl.md"),
  banner("docs/dsl-syntax.md + component registries") +
    readFileSync(resolve("docs/dsl-syntax.md"), "utf8").trimEnd() +
    "\n\n# Part 2 — Component Reference (generated)\n\n" +
    renderComponentReference()
);

console.log(`Built ib-deck ${buildId}: main.js, plotly.min.js, dist/skill/{scripts/doctor.js, references/*.md}`);
