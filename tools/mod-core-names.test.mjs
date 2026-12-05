import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { coreNameBudget, coreNameExitCode, scanCoreNames, scanFolder } from "./mod-core-names.mjs";

describe("scanCoreNames", () => {
  it("follows aliases, assignments, and nested destructuring", () => {
    const source = `
      function activate(ctx) {
        const context = ctx;
        const { core: primary } = context;
        const secondary = (primary as Core)!;
        const { Rng: Random, ["loc"]: locate, TV: { RING } } = secondary;
        let later;
        const show = () => later?.FEAT;
        later = secondary;
        return ctx?.["core"]?.["DDGRID"];
      }
    `;
    expect(scanCoreNames(source)).toEqual(["DDGRID", "FEAT", "Rng", "TV", "loc"]);
  });

  it("tracks the API 2 engine namespace and keeps shadowed aliases distinct", () => {
    const source = `
      const format = ({ DDGRID }) => DDGRID;
      export default {
        engineHooks({ engine }) {
          const core = engine.core;
          (() => core.loc)();
          ((core) => core.unrelated)({});
          format(core);
        },
        start(mod) {
          const engine = mod.engine;
          engine?.core?.Rng;
        },
      };
    `;
    expect(scanCoreNames(source, "D:/example/plugin.js")).toEqual(["DDGRID", "Rng", "loc"]);
  });

  it("ignores comments, strings, dynamic keys, writes, and an unused alias", () => {
    expect(scanCoreNames(`
      const core = ctx.core;
      // ctx.core.Comment
      const text = "ctx.core.String";
      const unrelated = record.core.Value;
      core[key];
      core.writeOnly = 1;
      delete core.deleted;
    `)).toEqual([]);
  });

  it("reads assignment destructuring through a destructured context alias", () => {
    expect(scanCoreNames(`
      let core, TV, locate;
      ({ core } = ctx);
      ({ TV, loc: locate } = core);
    `)).toEqual(["TV", "loc"]);
  });
});

describe("scanFolder", () => {
  function scanFixture(plugin, helper) {
    const folder = mkdtempSync(join(import.meta.dirname, ".mod-core-names-"));
    try {
      writeFileSync(join(folder, "plugin.ts"), plugin);
      writeFileSync(join(folder, "helper.ts"), helper);
      return scanFolder(folder);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  }

  it("tracks typed and untyped Core parameters across a relative import", () => {
    expect(scanFixture(`
      import { readTyped, readUntyped } from "./helper.js";
      readTyped(ctx.core);
      readUntyped(ctx.core);
    `, `
      export function readTyped(core: typeof import("@rpgm-tools/neo-angband-core")) {
        const { loc, FEAT } = core;
        return [loc, FEAT];
      }
      export const readUntyped = ({ DDGRID }) => DDGRID;
    `)).toEqual(["DDGRID", "FEAT", "loc"]);
  });

  it("recognizes imported Core aliases in annotations without a tracked argument", () => {
    expect(scanFixture(`
      import type { Core } from "./helper";
      export function read({ FEAT }: Core, holder: { injected: Core }) {
        let core: Core = holder.injected;
        return [FEAT, core.Rng, holder["injected"].loc];
      }
    `, `
      type Namespace = typeof import("@rpgm-tools/neo-angband-core");
      export type Core = Readonly<Omit<Pick<Namespace, "FEAT" | "Rng" | "loc">, never>> & {};
    `)).toEqual(["FEAT", "Rng", "loc"]);
  });

  it("ignores an unrelated parameter named core", () => {
    expect(scanFixture(`
      import { read } from "./helper";
      read({ unrelated: true });
    `, `
      type Core = { unrelated: boolean };
      export const read = (core: Readonly<Core>) => core.unrelated;
    `)).toEqual([]);
  });
});

describe("Core name budget", () => {
  const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
  const promised = JSON.parse(read("../packages/core/mod-core-guaranteed.json")).exports.map(({ name }) => name);
  const surface = JSON.parse(read("../packages/core/mod-api-surface.json")).exports;

  it("matches the compatibility table", () => {
    const section = read("../docs/modding/MOD_COMPATIBILITY.md").split("#### There are two such namespaces")[0];
    const table = section.split("| Export | `typeof` | Called by |")[1];
    const names = [...table.matchAll(/^\| `(\w+)` \|/gmu)].map((match) => match[1]);
    expect(promised).toEqual(names);
  });

  it("reports allowed exceptions and the unused names across multiple mods", () => {
    const budget = coreNameBudget([
      { input: "first", names: ["TV", "FlagSet"] },
      { input: "second", names: ["loc"] },
    ], promised, surface);
    expect(budget.mods[0]).toEqual({ input: "first", outside: ["FlagSet"], missing: [] });
    expect(budget.unused).toEqual(promised.filter((name) => name !== "TV" && name !== "loc").sort());
    expect(coreNameExitCode(budget.mods, false)).toBe(0);
    expect(coreNameExitCode(budget.mods, true)).toBe(1);
  });

  it("fails on a missing export without the strict flag", () => {
    const { mods } = coreNameBudget([
      { input: "first", names: scanCoreNames("ctx.core.noSuchCoreExport") },
    ], promised, surface);
    expect(mods[0].missing).toEqual(["noSuchCoreExport"]);
    expect(coreNameExitCode(mods, false)).toBe(1);
  });
});
