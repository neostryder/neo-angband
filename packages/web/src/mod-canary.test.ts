/**
 * The curated mods, checked against what their repositories actually serve TODAY,
 * by the route a player's game takes.
 *
 * WHY THIS EXISTS. Everything here is checked at install time, on the player's
 * machine, so the way a broken promise is normally discovered is by having an install
 * fail. Nothing checked it before that, and on 2026-07-31 two separate breakages went
 * out and were both caught by accident:
 *
 *   - Wiring the `engine` gate (#164) revealed that two shipped manifests declared
 *     `"engine": "4.2.x"` - the upstream Angband release, not the port's version - at
 *     tags that were being offered. The gate would have refused both mods on the live
 *     site.
 *   - The linoleum tile archives were rebuilt by a renamed converter, so the bytes at
 *     the tag changed under a pinned digest. Local verification agreed with a stale
 *     cache and said nothing.
 *
 * Neither belongs to a code change in this repository, which is exactly why no other
 * test here can see them: the failure is that the WORLD moved, not that the source
 * did. This runs against the network and says so out loud.
 *
 * WHAT CHANGED WHEN RECOMMENDED_MODS WENT, because this file lost a check and it
 * should not be quiet about it. It used to read a catalogue compiled into the build -
 * repo, tag, and a SHA-256 per file - and could therefore assert that the bytes at a
 * pinned tag still hashed to the pinned value. **That assertion is gone, because the
 * value it compared against is gone**; a mod is now discovered from its own
 * repository, and nothing here knows what its files are supposed to hash to. What
 * replaces it is not a substitute for it: it is the rest of the promise, checked
 * through the code a player actually runs.
 *
 * That is a real trade and it went the other way on purpose - see mod-registry.ts for
 * why. What this file can still say, and now says through `discoverMod` rather than
 * through a literal:
 *
 *   1. the curated list is readable and CORS-open, so the static build can read it;
 *   2. every repository it names, community mods included, still describes a mod
 *      this game could install;
 *   3. each manifest's `engine` range still admits THIS build's ENGINE_VERSION;
 *   4. its `modApi` still matches this host's, when it ships code;
 *   5. every declared payload file is still served, at the tag, with CORS open;
 *   6. and the qol plugin, DOWNLOADED, still does what it says.
 *
 * OFF BY DEFAULT, and deliberately not part of `pnpm test`. It needs the network and
 * GitHub, and a PR must not go red because a CDN hiccupped - a check that cries wolf
 * gets ignored, and this one has to be believed. It runs on a schedule in its own
 * workflow (.github/workflows/mod-canary.yml) and on demand:
 *
 *   MOD_CANARY=1 pnpm --dir packages/web exec vitest run src/mod-canary.test.ts
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setImmediate } from "node:timers/promises";
import { unzipSync } from "fflate";
import { afterAll, describe, expect, it, vi } from "vitest";
import { composeModHooks, createModRegistryHost, ENGINE_VERSION, OptionState } from "@rpgm-tools/neo-angband-core";
import type { GameState } from "@rpgm-tools/neo-angband-core";
import { apiRangeVerdict, CapabilitySet, MOD_API2_VERSION, satisfies, validateManifest } from "@rpgm-tools/neo-angband-mod-sdk";
import type { Api2ModDefinition, PackManifest } from "@rpgm-tools/neo-angband-mod-sdk";
import { rawUrl } from "./mod-registry";
import { defaultChannel } from "./update";
import { DEFAULT_REGISTRY_URL, parseRegistry } from "./mod-curated";
import { discoverMod, type DiscoverEnv, type DiscoveredMod } from "./mod-discover";
import { api2Plugin, checkApi2Definition } from "./mod-api2-shim";
import { modPluginContext } from "./mod-context";
import { coreUsage, setCoreUsageRecording } from "./mod-core-usage";
import { modPrefs } from "./mod-prefs";
import { resolveModRules } from "./mod-store";
import { notifyOptionsChanged, optionsFingerprint } from "./options";

const ON = process.env["MOD_CANARY"] === "1";

/* The downloaded plugins run here, so this run also records which ctx.core names
 * each one reads, and prints the list at the end for the job log. */
if (ON) setCoreUsageRecording(true);
afterAll(() => {
  if (ON) console.log(`ctx.core usage by mod: ${JSON.stringify(coreUsage(), null, 2)}`);
});

/* Generous, because this is a scheduled job and not a keystroke: a large tile
 * archive is 10.6 MiB and the whole curated set is ~25 MiB. */
const TIMEOUT = 300_000;

/* A scheduled job against GitHub sees the odd hung or dropped request, and one of
 * those used to fail the whole run (2026-10-15 and 2026-10-19). Only a transport
 * failure or a status that means "try later" is retried, a few times with a short
 * pause and a cap on how long one request may take. A 404 or any other answer is
 * the world telling us something and is never retried, because a deleted tag or a
 * renamed file is exactly what this canary exists to report. */
const ATTEMPTS = 3;
const REQUEST_MS = 120_000;
const RETRY_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

/* The anonymous API allows 60 requests an hour, which two runs in a row can spend. A token,
 * when the environment has one, goes to api.github.com and nowhere else. */
function githubHeaders(url: string): Record<string, string> {
  const token = process.env["GITHUB_TOKEN"];
  return token && new URL(url).host === "api.github.com"
    ? { Authorization: `Bearer ${token}` }
    : {};
}

async function fetchWithRetry(url: string): Promise<Response> {
  let last: unknown;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(REQUEST_MS),
        headers: githubHeaders(url),
      });
      if (!RETRY_STATUS.has(res.status) || attempt === ATTEMPTS) return res;
      last = new Error(`HTTP ${String(res.status)} for ${url}`);
    } catch (e) {
      last = e;
    }
    await new Promise((resolve) => setTimeout(resolve, attempt * 2_000));
  }
  throw last instanceof Error ? last : new Error(String(last));
}

const env: DiscoverEnv = {
  engineVersion: ENGINE_VERSION,
  /* The channel a fresh install of THIS build starts on, which is what a player who never
   * touches the setting is offered. */
  channel: defaultChannel(ENGINE_VERSION),
  fetch: async (url) => {
    const res = await fetchWithRetry(url);
    return { ok: res.ok, status: res.status, text: () => res.text() };
  },
};

interface Fetched {
  readonly bytes: Uint8Array;
  readonly cors: string | null;
}

/* One download per URL for the whole file. The payload test and both manifest tests
 * read the same archives, and a 17 MiB tile archive fetched three times is how a
 * slow link turned a passing canary into a timeout. */
const downloads = new Map<string, Promise<Fetched>>();

function get(url: string): Promise<Fetched> {
  const known = downloads.get(url);
  if (known) return known;
  const started = (async (): Promise<Fetched> => {
    const res = await fetchWithRetry(url);
    if (!res.ok) throw new Error(`HTTP ${String(res.status)} for ${url}`);
    return {
      bytes: new Uint8Array(await res.arrayBuffer()),
      cors: res.headers.get("access-control-allow-origin"),
    };
  })();
  downloads.set(url, started);
  return started;
}

/**
 * Discover every repository the curated list names, its community mods included,
 * once, for the whole file.
 *
 * The list is the CHECKED-OUT mods/registry.json, which on the schedule is master
 * (the file every build fetches) and on a pull request is the list that request
 * would publish, so a listing is checked before it reaches anyone. The first test
 * below still fetches the live file to check it is served CORS-open.
 *
 * ONE PASS, not one per assertion. Discovery is three requests per mod against the
 * public API, and re-running it inside each `it` is how a scheduled job earns a rate
 * limit - which fails the run for a reason that has nothing to do with the mods.
 */
const discovered: Promise<readonly DiscoveredMod[]> = (async () => {
  if (!ON) return [];
  const file = join(import.meta.dirname, "..", "..", "..", "mods", "registry.json");
  const list = parseRegistry(readFileSync(file, "utf8"), "mods/registry.json");
  if (!list.ok) throw new Error(`the curated registry: ${list.problem}`);
  if (list.registry.problems.length > 0) {
    throw new Error(`the curated registry:\n  ${list.registry.problems.join("\n  ")}`);
  }
  const out: DiscoveredMod[] = [];
  const failed: string[] = [];
  for (const ref of [...list.registry.mods, ...list.registry.community]) {
    const r = await discoverMod(ref, env);
    if (r.ok) out.push(r.mod);
    else failed.push(`${ref.repo}: ${r.problem}`);
  }
  if (failed.length > 0) {
    /* A repository in MY curated list that cannot be discovered is my problem, not
     * the player's, so it fails the run rather than being logged and passed over. */
    throw new Error(`repositories that could not be discovered:\n  ${failed.join("\n  ")}`);
  }
  return out;
})();

/**
 * The mod's manifest.json as the game would read it after installing.
 *
 * Taken out of the ARCHIVE for an archive payload rather than fetched from the
 * repository root, because the archive is what an install actually unpacks - a root
 * manifest.json that disagreed with the one inside the zip is a difference only this
 * route can see.
 */
/* A manifest is `{ format, schemaVersion, data }`; the fields this file reads are in `data`. */
function unwrapManifest(parsed: Record<string, unknown>): Record<string, unknown> {
  const data = parsed["data"];
  return typeof data === "object" && data !== null && !Array.isArray(data)
    ? (data as Record<string, unknown>)
    : parsed;
}

async function manifestDocumentOf(mod: DiscoveredMod): Promise<Record<string, unknown>> {
  const files = mod.payload.filter((p) => p.kind === "file");
  const plain = files.find((f) => f.path.toLowerCase() === "manifest.json");
  if (plain) {
    const { bytes } = await get(rawUrl(mod.repo, mod.tag, plain.path));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
  }
  for (const archive of mod.payload.filter((p) => p.kind === "archive")) {
    const { bytes } = await get(rawUrl(mod.repo, mod.tag, archive.path));
    const entries = unzipSync(bytes);
    const key = Object.keys(entries).find((k) => k.toLowerCase() === "manifest.json");
    if (key) {
      return JSON.parse(new TextDecoder().decode(entries[key])) as Record<string, unknown>;
    }
  }
  throw new Error(`${mod.id}: nothing in this payload contains a manifest.json`);
}

async function manifestOf(mod: DiscoveredMod): Promise<Record<string, unknown>> {
  return unwrapManifest(await manifestDocumentOf(mod));
}

describe.skipIf(!ON)("the curated mods still serve what this build needs", () => {
  it(
    "the list is readable, and CORS-open so the static web build can read it too",
    async () => {
      const res = await fetchWithRetry(DEFAULT_REGISTRY_URL);
      expect(res.ok).toBe(true);
      /* The one header that decides whether the deployed site can do this at all.
       * Measured rather than assumed, because it is not this project's to guarantee. */
      expect(res.headers.get("access-control-allow-origin")).toBe("*");
    },
    TIMEOUT,
  );

  it(
    "has mods to check, so a green run is not an empty one",
    async () => {
      /* The guard on the guard. An empty list passes every assertion below, and this
       * canary's whole job is to be believed. */
      const mods = await discovered;
      expect(mods.length).toBeGreaterThan(0);
      for (const m of mods) expect(m.payload.length, m.id).toBeGreaterThan(0);
    },
    TIMEOUT,
  );

  it(
    "every declared payload file is served at the tag, with CORS open",
    async () => {
      /* What is left of the digest check, and it is honestly less: this says the
       * bytes are REACHABLE, not that they are the bytes the author published. The
       * value that could have said the second thing shipped inside the build and
       * went with it. A 404 here is still the common real failure - a tag deleted, a
       * file renamed, a repository made private - and it is the one a player meets
       * as a broken install. */
      const problems: string[] = [];
      for (const mod of await discovered) {
        for (const entry of mod.payload) {
          const url = rawUrl(mod.repo, mod.tag, entry.path);
          try {
            const got = await get(url);
            if (got.bytes.length === 0) problems.push(`${mod.id}: ${entry.path} is empty`);
            /* Re-measured here because it is a property of GitHub's serving policy,
             * not of this repository: without it the static build installs nothing. */
            if (got.cors !== "*") problems.push(`${mod.id}: ${entry.path} CORS ${String(got.cors)}`);
          } catch (e) {
            problems.push(`${mod.id}: ${entry.path}: ${String(e)}`);
          }
        }
      }
      expect(problems).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    "every manifest declares an engine range this build satisfies",
    async () => {
      /* The check the #164 gate applies at load time, applied to the bytes at the tag
       * instead of to the working tree. A manifest fixed but not re-tagged is
       * invisible to every other test in this repository.
       *
       * Asserted on the MANIFEST as well as on discoverMod's `compatible`, because
       * they are two different claims: `compatible` is the loader's verdict, which a
       * content-only mod can pass while declaring a range this build sits outside. */
      const problems: string[] = [];
      for (const mod of await discovered) {
        const manifest = await manifestOf(mod);
        if (manifest["id"] !== mod.id) {
          problems.push(`${mod.repo}: manifest id ${String(manifest["id"])} vs ${mod.id}`);
        }
        /* The range is `engine.range`; an older manifest wrote the range as the value. */
        const engine = manifest["engine"];
        const range =
          typeof engine === "object" && engine !== null
            ? (engine as Record<string, unknown>)["range"]
            : engine;
        if (range === undefined) continue; // declaring none is allowed
        if (typeof range !== "string" || !satisfies(ENGINE_VERSION, range)) {
          problems.push(
            `${mod.id} declares engine ${String(range)}; this build is ${ENGINE_VERSION}`,
          );
        }
      }
      expect(problems).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    "every mod that ships code targets this host's mod API",
    async () => {
      const problems: string[] = [];
      let checked = 0;
      for (const mod of await discovered) {
        const manifest = await manifestOf(mod);
        const facets = manifest["facets"];
        const shipsCode =
          manifest["shape"] === "plugin" || (Array.isArray(facets) && facets.includes("plugin"));
        if (!shipsCode) continue;
        checked++;
        const api = manifest["api"];
        const verdict = typeof api === "string" ? apiRangeVerdict(api) : undefined;
        if (verdict === undefined || !verdict.ok) {
          problems.push(
            `${mod.id}: ${verdict === undefined ? "declares no api range" : verdict.why}`,
          );
        }
      }
      expect(problems).toEqual([]);
      /* Not a tautology: if every curated mod stopped shipping code this assertion
       * would pass by checking nothing, and the API-version gate would go unwatched. */
      expect(checked, "no curated mod ships code any more").toBeGreaterThan(0);
    },
    TIMEOUT,
  );
});

describe.skipIf(ON)("the canary is off by default", () => {
  it("is opt-in, so a network hiccup cannot fail a PR", () => {
    /* Not a tautology: it pins that the gate is an environment variable and that the
     * suite above is genuinely skipped without it, which is the difference between
     * "off by default" and "nobody has run it". */
    expect(ON).toBe(false);
  });
});

function optionSessions(
  definition: Api2ModDefinition,
  manifest: PackManifest,
  flags: Record<string, boolean>,
) {
  const store = new Map<string, string>();
  const prefs = modPrefs(manifest.id, {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => void store.set(k, v),
    removeItem: (k) => void store.delete(k),
  });
  const capabilities = CapabilitySet.fromManifest(manifest);
  const plugin = api2Plugin(definition, () => ({
    grants: capabilities,
    tier: "first-party",
    execution: "in-process",
  }));
  const log = vi.fn<(message: string) => void>();

  return {
    prefs,
    stop: () => plugin.uninstall?.(),
    async open(options: OptionState, newCharacter: boolean): Promise<GameState> {
      plugin.uninstall?.();
      const hooks = plugin.hooks?.(modPluginContext(manifest.id, flags, undefined, {}, { capabilities }));
      const state = { options, modHooks: composeModHooks([hooks ?? {}]) } as GameState;
      const ctx = modPluginContext(manifest.id, flags, state, {}, { capabilities, prefs, newCharacter });
      const register = plugin.register;
      expect(register).toBeTypeOf("function");
      register?.(createModRegistryHost({ state }, capabilities), { ...ctx, log });
      await setImmediate();
      expect(log.mock.calls.filter(([message]) => message.startsWith("start failed:"))).toEqual([]);
      return state;
    },
  };
}

it.skipIf(!ON)("optionsChanged", async () => {
  const optionsChanged = vi.fn();
  const start = vi.fn<NonNullable<Api2ModDefinition["start"]>>();
  const sessions = optionSessions({
    api: MOD_API2_VERSION,
    hooks: () => ({ optionsChanged }),
    start,
  }, {
    id: "options-canary",
    name: "options-canary",
    version: "1.0.0",
    shape: "plugin",
    capabilities: ["engine:access"],
  }, {});
  try {
    const options = new OptionState();
    const state = await sessions.open(options, true);
    const before = optionsFingerprint(state);
    notifyOptionsChanged(state, before);
    expect(optionsChanged).not.toHaveBeenCalled();

    options.set("use_sound", true);
    notifyOptionsChanged(state, before);
    expect(optionsChanged).toHaveBeenCalledExactlyOnceWith(options.snapshot());
    expect(start.mock.calls[0]?.[0].meta.newCharacter).toBe(true);
    expect(start.mock.calls[0]?.[0].engine?.state).toBe(state);

    expect(await start.mock.calls[0]?.[0].store.prefs.set(8)).toMatchObject({ ok: true });
    await sessions.open(OptionState.restore(options.snapshot()), false);
    expect(start.mock.calls[1]?.[0].meta.newCharacter).toBe(false);
    expect(await start.mock.calls[1]?.[0].store.prefs.get()).toMatchObject({ ok: true, value: 8 });
  } finally {
    sessions.stop();
  }
});

async function checkQolOptions(bytes: Uint8Array, manifest: PackManifest): Promise<void> {
  const loaded = (await import(
    /* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(bytes).toString("base64")}`
  )) as { default: Api2ModDefinition };
  expect(checkApi2Definition(loaded.default)).toBeNull();
  const flags = resolveModRules((manifest.rules ?? []).map((rule) => ({ rule })), {});
  expect(flags["qol.rememberSettings"]).toBe(true);
  expect(flags["qol.rememberCheats"]).toBe(false);
  expect(manifest.capabilities).toContain("engine:access");

  const sessions = optionSessions(loaded.default, manifest, flags);
  try {
    const first = new OptionState();
    const state = await sessions.open(first, true);
    expect(state.modHooks?.optionsChanged, "the mod listens for option changes").toBeTypeOf("function");

    const before = optionsFingerprint(state);
    first.set("use_sound", true);
    first.hitpointWarn = 8;
    first.set("cheat_live", true);
    expect(first.get("score_live")).toBe(true);
    notifyOptionsChanged(state, before);
    await setImmediate();
    expect(sessions.prefs.get(), "the mod wrote its preferences").not.toBeNull();

    const second = new OptionState();
    expect(second.get("use_sound")).toBe(false);
    await sessions.open(second, true);
    expect(second.get("use_sound"), "the setting carried over").toBe(true);
    expect(second.hitpointWarn).toBe(8);
    expect(second.get("cheat_live"), "cheats are not inherited by default").toBe(false);
    expect(second.get("score_live")).toBe(false);

    const saved = new OptionState();
    saved.hitpointWarn = 4;
    const snapshot = saved.snapshot();
    const restored = OptionState.restore(snapshot);
    await sessions.open(restored, false);
    expect(restored.snapshot()).toEqual(snapshot);
  } finally {
    sessions.stop();
  }
}

describe.skipIf(!ON)("the qol mod, downloaded and actually run", () => {
  it(
    "remembers a setting, and applies it to a new character",
    async () => {
      const mod = (await discovered).find((m) => m.id === "qol");
      if (!mod) throw new Error("qol is not in the curated list any more");

      const manifest = validateManifest(await manifestDocumentOf(mod));
      expect(manifest.runtime).toBe("in-process");
      expect(manifest.entry).toBe("plugin.js");
      const entry = mod.payload.find((p) => p.kind === "file" && p.path === manifest.entry);
      if (!entry) throw new Error("qol ships no plugin.js");
      const { bytes } = await get(rawUrl(mod.repo, mod.tag, entry.path));
      await checkQolOptions(bytes, manifest);
    },
    TIMEOUT,
  );
});
