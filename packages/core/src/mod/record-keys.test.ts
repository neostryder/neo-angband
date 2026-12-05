/**
 * The Mods screen depends on this table to recognize shipped record keys and
 * fields that only mod records supply. Exact equality catches both missing
 * keys and unexpected additions.
 */

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CORE_RECORD_KEYS, extensionData } from "./record-keys.js";

const packDir = fileURLToPath(new URL("../../../content/pack", import.meta.url));

const additionalKeys: Readonly<Record<string, readonly string[]>> = {
  artifact: ["light-curse"],
  class: ["exp"],
  curse: ["light-curse"],
  ego_item: ["curse", "light-curse"],
  monster_spell: ["type"],
};

function expectedKeys(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const file of readdirSync(packDir).filter((f) => f.endsWith(".json")).sort()) {
    const stem = file.replace(/\.json$/, "");
    const raw = JSON.parse(readFileSync(`${packDir}/${file}`, "utf8")) as
      | unknown[]
      | { records: unknown[] };
    const records = Array.isArray(raw) ? raw : raw.records;
    if (!Array.isArray(records)) continue;
    const keys = new Set(additionalKeys[stem]);
    for (const r of records) {
      if (r !== null && typeof r === "object" && !Array.isArray(r)) {
        for (const k of Object.keys(r)) keys.add(k);
      }
    }
    out[stem] = [...keys].sort();
  }
  return out;
}

describe("CORE_RECORD_KEYS", () => {
  it("matches the shipped pack and the additional loader and binder keys exactly", () => {
    expect(CORE_RECORD_KEYS).toEqual(expectedKeys());
  });

  it("covers every record file the pack ships", () => {
    expect(Object.keys(CORE_RECORD_KEYS)).toHaveLength(44);
    for (const stem of ["object", "monster", "ego_item", "vault", "terrain"]) {
      expect(CORE_RECORD_KEYS[stem], stem).toBeDefined();
    }
  });
});

describe("extensionData", () => {
  it("returns undefined for a record made only of core's own keys", () => {
    /* The overwhelmingly common case. Undefined rather than {} so `ext` being
     * present on a bound record MEANS a mod added something. */
    expect(extensionData("object", { name: "Dagger", type: "sword" })).toBeUndefined();
  });

  it("returns only the keys core does not know, not the whole record", () => {
    const ext = extensionData("object", {
      name: "Dagger",
      type: "sword",
      attack: { hd: "1d5" },
      "gore:bleed": { dice: "1d3", turns: 5 },
    });
    expect(ext).toEqual({ "gore:bleed": { dice: "1d3", turns: 5 } });
    /* Core's own fields must NOT be duplicated in here: a mod reading
     * ext.attack would be reading the pre-bind value and could disagree with
     * the bound one forever without either being wrong. */
    expect(ext?.["attack"]).toBeUndefined();
    expect(ext?.["name"]).toBeUndefined();
  });

  it("freezes what it returns, so one mod cannot rewrite what another reads", () => {
    const ext = extensionData("object", { name: "x", type: "sword", "gore:bleed": 1 }) as Record<
      string,
      unknown
    >;
    expect(Object.isFrozen(ext)).toBe(true);
  });

  it("ignores an unqualified key core does not know, which is a typo not a field", () => {
    /* `atack` is not an extension - it is a misspelling of `attack`, and
     * treating it as one would show the author their field in `ext` and let
     * them believe the patch worked. Only a namespaced key qualifies; the
     * misspelling is reported by the host, which has the key table to see it. */
    expect(extensionData("object", { name: "Dagger", atack: 1 })).toBeUndefined();
  });

  it("refuses to guess about a file core ships no data for", () => {
    /* Treating an unknown file as "every key is an extension" would hand a mod
     * an ext full of fields core actually binds - confidently wrong, which is
     * worse than declining. */
    expect(extensionData("not_a_real_file", { anything: 1 })).toBeUndefined();
  });
});
