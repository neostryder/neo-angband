# Checks for mod repositories

The examples run from a mod repository with a Neo Angband checkout at `../neo-angband` and use the Node version declared by that checkout. The Core-name check uses the checkout's development dependencies. The knowledge check uses its built Core package. Each command supports `--help`.

## Core-name budget

`node ../neo-angband/tools/mod-core-names.mjs [--fail-outside] .` scans JavaScript and TypeScript for statically named Core reads, including destructuring, aliases, and literal bracket access. A plugin file can stand in for a folder. Multiple inputs add a list of promised exports that none of the inputs reads. The report compares reads with the checkout's compatibility promise and Core export snapshot. Exit status is 0 for a successful scan, including reads outside the promise. A missing export, an input error, or an outside read with `--fail-outside` exits 1.

Folder scans follow direct calls through relative imports between scanned files. They also recognize parameters, variables, and properties declared as `typeof import("@rpgm-tools/neo-angband-core")`, including type aliases, `Pick`, `Omit`, `Readonly`, and intersections. A single-file scan uses local alias and call tracking. Both modes skip dynamic keys, spread-based reads or argument forwarding, and reflection.

## Engine floor

`node ../neo-angband/tools/mod-engine-floor.mjs [--fail-on-lag] .` prints the mod name, lowest allowed engine version, newest published Core version on npm's `latest` and `next` tags, and `ok` or `lags`. A lower or absent floor reports `lags`. Multiple folders or GitHub repository addresses can be supplied. Repository addresses read the default-branch manifest, and no inputs select the first-party repositories. `--core-version VERSION` bypasses npm, and local folders make that invocation fully offline. GitHub requests use `GITHUB_TOKEN` or `GH_TOKEN` when set. Exit status is 0 for successful reports, or 1 for input and fetch errors or any lag with `--fail-on-lag`. A floor verdict measures the lower bound of a range. The loader still checks the entire range.

## Unidentified-item text

`node ../neo-angband/tools/mod-knowledge-leak.mjs --module ./test/item-text.mjs [EXPORT ...]` calls the selected module exports, or every exported function by default. Each function receives a fresh fixture with the live `item`, `player`, `env`, and `desc` inputs, a player-facing `known` view, and the `hidden` facts. Functions may return a string, an array of strings, or a promise for either. `--strings FILE` reads a JSON array of strings, and `--strings -` reads it from standard input. Mod tests can import `checkKnowledgeProducers({ render })` or call `findKnowledgeLeaks(strings, (await createKnowledgeFixture()).hidden)` and assert that the returned list is empty. The check matches hidden rune, curse, and true kind names, modifier values, and signs in modifier labels or value slots. Exit status is 0 for clean output and 1 for leaks or input errors.
