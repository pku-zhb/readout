#!/usr/bin/env bun
import { resolve } from "node:path";

const result = await Bun.build({
  entrypoints: [resolve("src/main.ts")],
  outdir: resolve("."),
  naming: "main.js",
  format: "cjs",
  target: "node",
  external: ["obsidian", "electron", "@codemirror/*"],
  minify: false,
});

if (!result.success) {
  console.error("Build failed:", result.logs);
  process.exit(1);
}

console.log("Built main.js successfully.");
