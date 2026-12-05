#!/usr/bin/env node
/**
 * Check player-facing text against Core's unidentified-item fixture.
 *
 *   node tools/mod-knowledge-leak.mjs --module FILE [EXPORT ...]
 *   node tools/mod-knowledge-leak.mjs --strings FILE
 *
 * A producer receives a fresh fixture and returns a string or an array of
 * strings, optionally through a promise. A strings file is a JSON array.
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createKnowledgeFixture } from "./mod-knowledge-leak-fixture.mjs";

export { createKnowledgeFixture };

const word = "[\\p{L}\\p{N}_]";
const escapePattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

function normalize(text) {
  return text.normalize("NFKC").replace(/\u2212/gu, "-").replace(/\s+/gu, " ").trim();
}

function words(text) {
  return `(?<!${word})${escapePattern(normalize(text))}(?!${word})`;
}

function modifierPattern({ name, value }) {
  const sign = value < 0 ? "-" : "\\+";
  const magnitude = `(?<![\\p{L}\\p{N}_.])${Math.abs(value)}(?!${word}|\\.\\d)`;
  // A sign on its own needs a modifier label or an Angband-style value slot.
  const signOnly = `(?:${words(name)}\\s*[:=]?\\s*${sign}(?!${word})|${sign}\\s*${words(name)}|[<(]\\s*${sign}\\s*\\??\\s*[>)])`;
  return new RegExp(`${magnitude}|${signOnly}`, "iu");
}

/** Report the hidden facts shown by each string in the order provided. */
export function findKnowledgeLeaks(strings, hidden) {
  if (!Array.isArray(strings) || strings.some((line) => typeof line !== "string")) {
    throw new Error("expected player-facing text as an array of strings");
  }
  const facts = [
    ["flavor", hidden.flavorName],
    ...hidden.runes.map((name) => ["rune", name]),
    ...hidden.curses.map((name) => ["curse", name]),
  ].map(([kind, value]) => ({ kind, value, pattern: new RegExp(words(value), "iu") }));
  for (const entry of hidden.modifiers) {
    const value = `${entry.name} ${entry.value > 0 ? "+" : ""}${entry.value}`;
    facts.push({ kind: "modifier", value, pattern: modifierPattern(entry) });
  }
  return strings.flatMap((line, index) => {
    const normalized = normalize(line);
    return facts.filter(({ pattern }) => pattern.test(normalized))
      .map(({ kind, value }) => ({ index, kind, value }));
  });
}

/** Run named text producers independently, with fresh player knowledge each time. */
export async function checkKnowledgeProducers(producers) {
  const entries = Object.entries(producers);
  if (entries.length === 0) throw new Error("expected at least one text producer");
  const findings = [];
  for (const [producer, render] of entries) {
    if (typeof render !== "function") throw new Error(`${producer}: expected a text producer function`);
    const fixture = await createKnowledgeFixture();
    const output = await render(fixture);
    const strings = typeof output === "string" ? [output] : output;
    findings.push(...findKnowledgeLeaks(strings, fixture.hidden).map((leak) => ({ producer, ...leak })));
  }
  return findings;
}

const usage = "Usage: node tools/mod-knowledge-leak.mjs --module FILE [EXPORT ...] | --strings FILE\n";

async function main([mode, file, ...exports]) {
  if (mode === "--help") {
    process.stdout.write(usage);
    return;
  }
  let leaks;
  if (mode === "--strings" && file && exports.length === 0) {
    const fixture = await createKnowledgeFixture();
    leaks = findKnowledgeLeaks(JSON.parse(readFileSync(file === "-" ? 0 : file, "utf8")), fixture.hidden);
  } else if (mode === "--module" && file) {
    const mod = await import(pathToFileURL(resolve(file)).href);
    const names = exports.length ? exports : Object.keys(mod).filter((name) => typeof mod[name] === "function");
    leaks = await checkKnowledgeProducers(Object.fromEntries(names.map((name) => [name, mod[name]])));
  } else {
    throw new Error(usage.trim());
  }
  for (const { producer, index, kind, value } of leaks) {
    const label = producer ? `${producer} output` : "output";
    process.stdout.write(`${label} ${index + 1}: hidden ${kind}: ${value}\n`);
  }
  if (leaks.length) process.exitCode = 1;
  else process.stdout.write("No hidden item facts found.\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
