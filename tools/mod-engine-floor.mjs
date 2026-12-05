#!/usr/bin/env node
/**
 * Report mod engine floors against the newest Core version on npm's latest or next tag.
 *
 *   node tools/mod-engine-floor.mjs [--core-version VERSION] [--fail-on-lag] [MOD ...]
 *
 * MOD is a local folder or a GitHub repository address. With no inputs, the
 * first-party lists supply the repositories. A repository supplies its default
 * branch manifest. Local inputs and --core-version together run offline.
 */

import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { compareSemver, satisfies } from "../packages/mod-sdk/src/semver.ts";
import { oneLine, readSources, repoName } from "./mod-list.mjs";

const coreManifest = new URL("../packages/core/package.json", import.meta.url);
const lowestVersion = "0.0.0-0";

function versionForComparison(version) {
  if (typeof version !== "string" ||
    !/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)){2}(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u.test(version)) {
    throw new Error(`invalid Core version: ${String(version)}`);
  }
  return version.split("+", 1)[0];
}

/** Find the minimum version in the range grammar used by the engine loader. */
export function engineFloor(range) {
  if (range === undefined) return null;
  if (typeof range !== "string" || range.trim() === "") throw new Error("expected an engine range");
  let floor = null;
  for (const token of range.trim().split(/\s+/u)) {
    // The SDK can short-circuit a comparator set before it validates every token.
    satisfies(lowestVersion, token);
    const [, op, major, minor, patch, pre] = /^(>=|<=|>|<|=|\^|~)?([\dxX*]+)(?:\.([\dxX*]+))?(?:\.([\dxX*]+))?(-.*)?$/u.exec(token);
    if (op === "<" || op === "<=" || !/^\d+$/u.test(major)) continue;
    const bound = `${Number(major)}.${Number(minor) || 0}.${Number(patch) || 0}${pre ?? ""}`;
    // A strict lower bound starts at its immediate successor in precedence.
    const first = op !== ">" ? bound : pre ? `${bound}.0`
      : `${Number(major)}.${Number(minor) || 0}.${(Number(patch) || 0) + 1}-0`;
    if (floor === null || compareSemver(first, floor) > 0) floor = first;
  }
  if (!satisfies(floor ?? lowestVersion, range)) throw new Error(`empty engine range: ${range}`);
  return floor;
}

/** Read either manifest format and compare the declared floor to published Core. */
export function floorVerdict(manifest, published) {
  const current = versionForComparison(published);
  const data = manifest?.data ?? manifest;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("expected a manifest object");
  }
  const engine = data.engine;
  const range = typeof engine === "object" && engine !== null ? engine.range : engine;
  if (engine !== undefined && range === undefined) throw new Error("expected engine.range");
  const floor = engineFloor(range);
  return {
    name: oneLine(data.name || data.id || ""),
    floor,
    published,
    status: floor === null || compareSemver(floor, current) < 0 ? "lags" : "ok",
  };
}

/** Compare the stable and beta channels by precedence, including stale tags. */
export function newestCoreTag({ latest, next }) {
  if (latest === undefined && next === undefined) throw new Error("Core has no latest or next npm dist-tag");
  if (latest === undefined) {
    versionForComparison(next);
    return next;
  }
  const stable = versionForComparison(latest);
  return next !== undefined && compareSemver(versionForComparison(next), stable) > 0 ? next : latest;
}

export async function publishedCoreVersion(get = fetch) {
  const { name } = JSON.parse(readFileSync(coreManifest, "utf8"));
  const res = await get(`https://registry.npmjs.org/-/package/${encodeURIComponent(name)}/dist-tags`);
  if (!res.ok) throw new Error(`Core dist-tags request failed (HTTP ${res.status})`);
  return newestCoreTag(await res.json());
}

export function firstPartyRepositories() {
  return [...new Set(readSources().firstParty.map(({ repo }) => repo))];
}

export async function readModManifest(input, { fetch: get = fetch, token } = {}) {
  if (existsSync(input) || isAbsolute(input) || input.startsWith("./") ||
    input.startsWith("../") || input.includes("\\")) {
    return JSON.parse(readFileSync(join(input, "manifest.json"), "utf8"));
  }
  const repo = repoName(input);
  const headers = { accept: "application/vnd.github.raw+json", "user-agent": "neo-angband-mod-engine-floor" };
  if (token) headers.authorization = `Bearer ${token}`;
  const res = await get(`https://api.github.com/repos/${repo}/contents/manifest.json`, { headers });
  if (!res.ok) throw new Error(`manifest request failed (HTTP ${res.status})`);
  return res.json();
}

async function main(argv) {
  let published;
  let failOnLag = false;
  const inputs = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help") {
      process.stdout.write("Usage: node tools/mod-engine-floor.mjs [--core-version VERSION] [--fail-on-lag] [MOD ...]\n");
      return;
    }
    if (arg === "--core-version") {
      published = argv[++i];
      versionForComparison(published);
    } else if (arg === "--fail-on-lag") {
      failOnLag = true;
    } else if (arg.startsWith("--")) {
      throw new Error(`unknown option: ${arg}`);
    } else {
      inputs.push(arg);
    }
  }
  const mods = inputs.length ? inputs : firstPartyRepositories();
  published ??= await publishedCoreVersion();
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const results = await Promise.allSettled(mods.map(async (input) =>
    floorVerdict(await readModManifest(input, { token }), published)));
  for (const [index, result] of results.entries()) {
    const input = mods[index];
    if (result.status === "rejected") {
      process.stderr.write(`${input}: ${result.reason.message}\n`);
      process.exitCode = 1;
      continue;
    }
    const { name, floor, status } = result.value;
    process.stdout.write(`${name || input}\tfloor ${floor ?? "none"}\tpublished ${published}\t${status}\n`);
    if (failOnLag && status === "lags") process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
