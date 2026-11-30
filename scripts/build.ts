#!/usr/bin/env bun
/**
 * Build everything a release needs:
 *   main.js, styles.css, manifest.json, plotly.min.js   -> Obsidian plugin
 *   dist/skill/SKILL.md                                 -> neutral tool skill entrypoint
 *   dist/skill/scripts/doctor.js                        -> bundled CLI Doctor
 *   dist/skill/references/{plugin.md, dsl.md}           -> strict docs for the readout skill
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

const buildId = process.env.READOUT_BUILD_ID || gitBuildId();
const define = { __READOUT_BUILD__: JSON.stringify(buildId) };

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

copyFileSync(resolve("node_modules/echarts/dist/echarts.min.js"), resolve("echarts.min.js"));

// 2. Doctor + strict skill docs + bundled chart engines + standalone browser core bundle
rmSync(resolve("dist"), { recursive: true, force: true });
mkdirSync(resolve("dist/skill/scripts"), { recursive: true });
mkdirSync(resolve("dist/skill/assets"), { recursive: true });
mkdirSync(resolve("dist/skill/references"), { recursive: true });
mkdirSync(resolve("dist/web"), { recursive: true });
copyFileSync(resolve("echarts.min.js"), resolve("dist/skill/assets/echarts.min.js"));
copyFileSync(resolve("plotly.min.js"), resolve("dist/skill/assets/plotly.min.js"));
await bundle(
  {
    entrypoints: [resolve("src/core/web.ts")],
    outdir: resolve("dist/web"),
    naming: "readout-core.js",
    format: "esm",
    target: "browser",
    minify: true,
    define,
  },
  "web-core"
);
copyFileSync(resolve("styles.css"), resolve("dist/web/readout.css"));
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

copyFileSync(resolve("docs/skill/SKILL.md"), resolve("dist/skill/SKILL.md"));
const { renderComponentReference } = await import("../src/core/reference.ts");
const banner = (src: string) =>
  `<!-- Generated from readout ${buildId} (${src}). Do not edit this copy; change the readout repo and redeploy. -->\n\n`;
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

console.log(`Built readout ${buildId}: main.js, plotly.min.js, dist/skill/{SKILL.md, scripts/doctor.js, references/*.md}`);
