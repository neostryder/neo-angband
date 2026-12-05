/**
 * API 2 policy tables: changes a mod declares as data, which the host applies
 * synchronously without calling the mod.
 *
 * A hook runs inside a turn, so it has to answer at once. A mod in a Worker
 * cannot: every call to it crosses a message channel. It declares a policy
 * table instead, and the host interprets the table on the hook's own call
 * site. Tables are a convenience for that, never a limit on what a mod may
 * change: an in-process mod may declare policies too, and a hook function it
 * also declares for the same hook takes precedence over the table.
 *
 * Every kind of table is one entry in `API2_POLICY_KINDS`. An entry names the
 * table, says where the host applies it (the hook it answers, or the game
 * registration it installs), checks a declared value, and turns a valid one
 * into what the host installs. `checkApi2Policies` and `api2PolicyEffects`
 * only walk that list, so a new kind of table is one new entry here and a
 * member of `Api2Policies`; the host needs no change unless the kind installs
 * a registration it has not met before.
 *
 * Tables are plain data with a small grammar: literal text rules (exact,
 * substring or prefix; no regular expressions, so no rule can stall a turn),
 * key lists, switches, and bounded numbers. Each kind bounds its own tables.
 */

import type {
  Api2EffectIntro,
  Api2HistoryAdd,
  Api2HistoryDecision,
  Api2HistoryDisplay,
  Api2HookName,
  Api2Hooks,
  Api2ListOffset,
  Api2ObjectInfoTextSite,
  Api2ScreenTextSite,
  Api2HelpTextSite,
} from "./hooks.js";

/** Object content keys use the same spelling as content.lookup. */
export type Api2StoreAllocationExcludePolicy = readonly { readonly file: "object"; readonly key: string }[];

/** How a rule's `find` text matches: the whole text, anywhere in it (every occurrence), or its start. */
export type Api2TextMatch = "exact" | "substring" | "prefix";

/** A value a rule's `where` filter compares a site field with. */
export type Api2PolicyScalar = string | number | boolean;

/**
 * One text rewrite. Rules apply in order, each to the text the one before it
 * produced. `where` limits a rule to the call sites whose named fields equal
 * the given values; a hook without a site (messageText, characterBackground)
 * takes no `where`.
 */
export interface Api2TextRule {
  readonly find: string;
  readonly replace: string;
  /** Defaults to "exact". */
  readonly match?: Api2TextMatch;
  readonly where?: Readonly<Record<string, Api2PolicyScalar>>;
}

/**
 * One history rule: a rewrite, as Api2TextRule, or `drop: true`, which keeps
 * the entry out of the history when its text matches.
 */
export interface Api2HistoryRule {
  readonly find: string;
  readonly replace?: string;
  readonly drop?: true;
  readonly match?: Api2TextMatch;
  readonly where?: Readonly<Record<string, Api2PolicyScalar>>;
}

/** A floor-list tiebreak key: an offset from the player, ascending, or descending with a minus sign. */
export type Api2ObjectListKey = "dy" | "-dy" | "dx" | "-dx";

/** One discount a store roll can give: `percent` off when a one-in-`oneIn` roll succeeds. */
export interface Api2DiscountTier {
  /** 1 to 1000000. */
  readonly oneIn: number;
  /** 1 to 99. */
  readonly percent: number;
}

/**
 * The store discount roll: when a store stocks an object, the tiers are tried
 * in order and the first roll that succeeds gives the stack its discount. An
 * object worth less than `minCost` is never discounted, and draws no roll.
 */
export interface Api2DiscountRollPolicy {
  /** Defaults to 0. */
  readonly minCost?: number;
  /** 1 to 16 tiers. */
  readonly tiers: readonly Api2DiscountTier[];
}

/**
 * One tile rule: a tile for a monster race or an object kind that the tile
 * pack does not draw, copied from another of the same sort. A rule only fills
 * a tile that nothing has assigned, so it never changes what a pack already
 * draws.
 */
export interface Api2TileRule {
  /** The monster race index to supply a tile for. Exactly one of `monster` and `object`. */
  readonly monster?: number;
  /** The object kind index to supply a tile for. */
  readonly object?: number;
  /** The index, of the same sort, whose current tile is copied. Exactly one of `like` and `cell`. */
  readonly like?: number;
  /**
   * A cell of the pack's tile sheet, `[column, row]`, each 0 to 127. Only a
   * fixed tile sheet has cells, so a rule with `cell` must name its `packs`,
   * cannot take a `hue`, and is skipped for a pack that is not a tile sheet.
   */
  readonly cell?: readonly [number, number];
  /** Degrees to rotate the copy's hue, 1 to 359. Absent copies it as it is; a pack that cannot recolour skips the rule. */
  readonly hue?: number;
  /** The ids of the packs the rule applies to. Absent means every pack. */
  readonly packs?: readonly string[];
}

export interface Api2WalkBlockedByDiggablePolicy {
  readonly kind: "walk-blocked-by-diggable";
  readonly attempt: "tunnel";
  readonly energy: "move";
  readonly step: false;
}

export interface Api2PrefErrorsPolicy {
  readonly kind: "pref-errors";
  readonly continueAfterError: boolean;
  readonly reportLimit: number;
}

export interface Api2StartingOptionsPolicy {
  readonly kind: "starting-options";
  readonly values: Readonly<Record<string, boolean>>;
  readonly hitpointWarn?: number;
  readonly delayFactor?: number;
  readonly lazymoveDelay?: number;
}

export interface Api2IgnorePolicyEntry {
  readonly tval: "light";
  readonly kindNameContains: "Torch" | "Lantern";
  readonly ignore: true;
}

export interface Api2DisplayOptionsPolicy {
  readonly kind: "display-options";
  readonly storeItemNameEllipsis: boolean;
  readonly storeSelectionDescription: boolean;
  readonly monsterListColorKey: boolean;
}

export interface Api2PurgeInputPolicy {
  readonly kind: "purge-input";
  readonly trigger: "F2";
  readonly modifiers: readonly [];
  readonly freshOnly: true;
  readonly escapeCount: number;
}

export interface Api2ValueFloorPolicy {
  readonly kind: "valueFloor";
  readonly tvals: readonly number[];
  readonly appliesTo: "egoOrPositiveToA";
  readonly comparison: "cheapestPlainSameTvalWithStrictlyGreaterAc";
  readonly price: "objectValueReal";
}

/** A strict lower bound on how often a monster with archery spells shoots. */
export interface Api2MonsterArcheryFrequencyPolicy {
  /** Whole percentage from 0 to 100; upstream dd0e40858 uses 25. */
  readonly greaterThan: number;
}

export interface Api2TrapAllocationPolicy {
  readonly kind: "trap-allocation";
  readonly count: { readonly depthDivisor: number; readonly min: number; readonly max: number; readonly divisor: number };
  readonly placement: "rooms" | "corridors" | "both";
}

export interface Api2RandartSetSizePolicy {
  readonly multiplier: number;
}

export type Api2CursedLightRadiusPolicy = boolean | { readonly marker: "LIGHT_CURSE" };

/** The policy tables a mod may declare. Every member is optional. */
export interface Api2Policies {
  readonly birthOptionAnnotations?: readonly { readonly name: string; readonly mark?: string; readonly hint?: string }[];
  readonly birthConfirmOptions?: boolean;
  readonly loadRehydration?: { readonly objectKnowledge: true; readonly noise: "restoreOrRebuild" };
  readonly experienceUpdates?: "levelChangeOnly";
  readonly flagIntersectionResult?: "removedBits";
  /** True counts only a monster's own stolen drops and saturates thefts at 65535. */
  readonly monsterOwnDropThefts?: boolean;
  /** True uses upstream lore masks, completeness checks, and first-sight learning. */
  readonly monsterLoreCompleteness?: boolean;
  /** True forgets remembered impassable player terrain without light, except with UNLIGHT. */
  readonly forgetUnlitImpassableTerrain?: boolean;
  /** True applies FORCE thrust from the blast centre, including coincident targets. */
  readonly forceFromBlastCenter?: boolean;
  /** True suppresses new up stairs under forced descent, preserving seeded connectors. */
  readonly forcedDescentStairs?: boolean;
  /** True uses computed state inputs for missile criticals in item information. */
  readonly missileCritFromState?: boolean;
  /** True uses remembered terrain, traps, and feature mimics for the status line's terrain entry. */
  readonly statusTerrainFromMemory?: boolean;
  /** True enables host-owned classic search commands and continuous search mode. */
  readonly classicSearch?: boolean;
  readonly monsterArcheryFrequency?: Api2MonsterArcheryFrequencyPolicy;
  readonly trapAllocation?: Api2TrapAllocationPolicy;
  readonly randartSetSize?: Api2RandartSetSizePolicy;
  readonly prefErrors?: Api2PrefErrorsPolicy;
  readonly startingOptions?: Api2StartingOptionsPolicy;
  readonly ignore?: readonly Api2IgnorePolicyEntry[];
  readonly displayOptions?: Api2DisplayOptionsPolicy;
  readonly purgeInput?: Api2PurgeInputPolicy;
  readonly walkBlockedByDiggable?: Api2WalkBlockedByDiggablePolicy;
  readonly messageText?: readonly Api2TextRule[];
  /** Literal prefixes of messages to pause after; 0 to 256 entries of 1 to 256 characters. */
  readonly messagePauseAfter?: readonly string[];
  /** Deterministic end-of-run alternatives: 1 to 256 plain lines of 1 to 72 characters. */
  readonly runEndLine?: readonly string[];
  /** A plain confirmation note of 1 to 160 characters. */
  readonly birthConfirmNote?: string;
  /** `where` may name `screen`, `part` and `column`. */
  readonly screenText?: readonly Api2TextRule[];
  /** Whole help groups; `where` may name `screen`, `kind` and `index`. */
  readonly helpText?: readonly Api2TextRule[];
  readonly characterBackground?: readonly Api2TextRule[];
  /** `where` may name `section`, `tval`, `kind` and `aware`. */
  readonly objectInfoText?: readonly Api2TextRule[];
  /** Rewrites the intro's text. `where` may name `effect`, `itemClass`, `aimed`, `activation` and `describedActivation`. */
  readonly effectIntro?: readonly Api2TextRule[];
  /** `where` may name `type` and `duplicate`. */
  readonly historyAdd?: readonly Api2HistoryRule[];
  /** `where` may name `type`. */
  readonly historyDisplay?: readonly Api2TextRule[];
  /** Keys tried in order; the first that differs orders the two entries. */
  readonly objectListOrder?: readonly Api2ObjectListKey[];
  /** True keeps monster noise and scent in the save. */
  readonly saveNoiseScent?: boolean;
  /** True lets a shapechange teach its obvious flags directly. */
  readonly shapeLearnObviousFlagsDirectly?: boolean;
  /** True includes every active curse and sticky item; the selector limits suppression to marked content. */
  readonly cursedLightRadius?: Api2CursedLightRadiusPolicy;
  /**
   * Timed-effect names a complete rest waits out, in place of the ten the
   * game waits for when this table is absent. An empty list waits on none.
   */
  readonly completeRestEffects?: readonly string[];
  /** True holds a blast's radius at the game's maximum projection range. */
  readonly projectionRadiusClamp?: boolean;
  /** True clears the noise and ages the scent of a level that comes back after being put aside. */
  readonly levelRevisitTracking?: boolean;
  /** The discount a store gives on the stock it makes. */
  readonly storeDiscountRoll?: Api2DiscountRollPolicy;
  readonly storeAllocationExclude?: Api2StoreAllocationExcludePolicy;
  readonly valueFloor?: Api2ValueFloorPolicy;
  /** Tiles for monsters and objects the tile pack does not draw. */
  readonly tileMap?: readonly Api2TileRule[];
}

/** The name of one policy table. */
export type Api2PolicyName = keyof Api2Policies;

/**
 * What a store discount roll is handed: the object's value and the game's own
 * random roll. The answer is a percentage, 0 for none.
 */
export type Api2DiscountRoll = (roll: { readonly cost: number; oneIn(n: number): boolean }) => number;

/**
 * The tile door a tile rule fills through, the same one an in-process tile
 * filler gets: it reads the tiles assigned now and writes only where nothing
 * is assigned. `T` is the engine's tile, which a rule never looks inside.
 */
export interface Api2TileFill<T = unknown> {
  readonly pack: { readonly engine: string; readonly id: string; readonly menuname: string };
  monsterTile(ridx: number): T | null;
  objectTile(kidx: number): T | null;
  fillMonster(ridx: number, tile: T): boolean;
  fillObject(kidx: number, tile: T): boolean;
  derive(donor: T, hue: number): T | null;
}

/** A tile filler built from tile rules. */
export type Api2TileFiller = (fill: Api2TileFill) => void;

/** Who the character is right now, as a player-tile provider is told it. */
export interface Api2PlayerTileView {
  /** The current shape's name ("fox", "werewolf", ...), or null in the normal shape. */
  readonly shape: string | null;
  /** The character's level, 1 to 50. */
  readonly level: number;
  /** The character's class name. */
  readonly cls: string;
  /** The character's race name. */
  readonly race: string;
}

/**
 * Which tile the player's own cell draws, asked once per frame. Answer from a
 * table built while filling (`fill.derive` makes the tiles), not by computing:
 * it runs in the render path. Null leaves the pack's own player tile, and the
 * first non-null answer in load order wins. `T` is the engine's tile.
 */
export type Api2PlayerTileProvider<T = unknown> = (view: Api2PlayerTileView) => T | null;

/** The game registrations a table can install, beside the hooks. */
export interface Api2PolicyRegistrations {
  loadRehydration?: { readonly objectKnowledge: true; readonly noise: "restoreOrRebuild" };
  experienceUpdates?: "levelChangeOnly";
  flagIntersectionResult?: "removedBits";
  monsterOwnDropThefts?: true;
  monsterLoreCompleteness?: true;
  forgetUnlitImpassableTerrain?: true;
  forceFromBlastCenter?: true;
  forcedDescentStairs?: true;
  missileCritFromState?: true;
  statusTerrainFromMemory?: true;
  classicSearch?: true;
  monsterArcheryFrequency?: Api2MonsterArcheryFrequencyPolicy;
  trapAllocation?: Api2TrapAllocationPolicy;
  randartSetSize?: Api2RandartSetSizePolicy;
  prefErrors?: Api2PrefErrorsPolicy;
  startingOptions?: Api2StartingOptionsPolicy;
  ignore?: readonly Api2IgnorePolicyEntry[];
  displayOptions?: Api2DisplayOptionsPolicy;
  purgeInput?: Api2PurgeInputPolicy;
  walkBlockedByDiggable?: Api2WalkBlockedByDiggablePolicy;
  /** Installed as the stores' discount roll. */
  discountRoll?: Api2DiscountRoll;
  storeAllocationExclude?: Api2StoreAllocationExcludePolicy;
  negotiateStore?: () => import("./store-negotiation.js").Api2StoreNegotiationHandler | null;
  valueFloor?: Api2ValueFloorPolicy;
  /** Installed as the game's projection radius seam. */
  projectionRadiusClamp?: true;
  /** Installed as the game's level revisit seam. */
  levelRevisitTracking?: true;
  /** Installed as the mod's tile filler. */
  tileFiller?: Api2TileFiller;
  /** Installed as the mod's player-tile provider. */
  playerTile?: Api2PlayerTileProvider;
}

/** What a mod's tables stand for: hooks the game folds in, and registrations the host installs. */
export interface Api2PolicyEffects {
  readonly hooks: Api2Hooks;
  readonly registrations: Api2PolicyRegistrations;
}

/** Where the host applies one kind of table. */
export type Api2PolicyTarget =
  | { readonly hook: Api2HookName }
  | { readonly registration: keyof Api2PolicyRegistrations };

/**
 * One kind of policy table. `check` sees any declared value; `apply` sees
 * only a value `check` accepted, and adds nothing for an empty table or a
 * false switch, so a mod only takes part in what it declared something for.
 */
export interface Api2PolicyKind {
  readonly name: Api2PolicyName;
  readonly capability: string;
  /** One line on what the table changes. */
  readonly summary: string;
  readonly target: Api2PolicyTarget;
  /** Why `value` is not a valid table of this kind, or null when it is. */
  check(value: unknown): string | null;
  /** Add what a valid table stands for to `out`. */
  apply(value: unknown, out: { hooks: Api2Hooks; registrations: Api2PolicyRegistrations }): void;
}

/** The bounds every kind holds its tables to. */
export const API2_POLICY_LIMITS = Object.freeze({
  /** Rules in one table. */
  rules: 256,
  /** Characters in one `find` or `replace`. */
  text: 4096,
  output: 16 * 1024,
  work: 1024 * 1024,
  /** Fields in one `where`. */
  where: 8,
  /** Tiers in a discount roll. */
  tiers: 16,
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isInt = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;

function unknownField(at: string, value: Record<string, unknown>, fields: readonly string[]): string | null {
  for (const key of Object.keys(value)) if (!fields.includes(key)) return `${at} has an unknown field "${key}"`;
  return null;
}

function listProblem(name: string, value: unknown): string | null {
  if (!Array.isArray(value)) return `${name} is a list`;
  if (value.length > API2_POLICY_LIMITS.rules) return `${name} holds at most ${String(API2_POLICY_LIMITS.rules)} rules`;
  return null;
}

function ruleProblem(table: string, index: number, value: unknown, history: boolean, allowed: readonly string[]): string | null {
  const at = `${table}[${String(index)}]`;
  if (!isRecord(value)) return `${at} is not an object`;
  const unknown = unknownField(at, value, ["find", "replace", "match", "where", ...(history ? ["drop"] : [])]);
  if (unknown) return unknown;
  const { find, replace, match, where, drop } = value;
  if (typeof find !== "string" || find.length === 0 || find.length > API2_POLICY_LIMITS.text) {
    return `${at}.find is text of 1 to ${String(API2_POLICY_LIMITS.text)} characters`;
  }
  if (history && drop !== undefined && drop !== true) return `${at}.drop is true or absent`;
  if (drop === true) {
    if (replace !== undefined) return `${at} either drops the entry or replaces its text, not both`;
  } else if (typeof replace !== "string" || replace.length > API2_POLICY_LIMITS.text) {
    return `${at}.replace is text of up to ${String(API2_POLICY_LIMITS.text)} characters`;
  }
  if (match !== undefined && match !== "exact" && match !== "substring" && match !== "prefix") {
    return `${at}.match is "exact", "substring" or "prefix"`;
  }
  if (where !== undefined) {
    if (!isRecord(where)) return `${at}.where is an object`;
    const keys = Object.keys(where);
    if (keys.length > API2_POLICY_LIMITS.where) return `${at}.where names at most ${String(API2_POLICY_LIMITS.where)} fields`;
    for (const key of keys) {
      if (!allowed.includes(key)) {
        return allowed.length === 0
          ? `${at}.where is not allowed: ${table} has no call site to filter`
          : `${at}.where may name ${allowed.join(", ")}, not "${key}"`;
      }
      const v = where[key];
      if (typeof v !== "string" && typeof v !== "boolean" && !(typeof v === "number" && Number.isFinite(v))) {
        return `${at}.where.${key} is a string, number or boolean`;
      }
    }
  }
  return null;
}

/** Whether a rule's `where` holds for a call site. */
function siteMatches(where: Api2TextRule["where"], site: object | undefined): boolean {
  if (where === undefined) return true;
  if (site === undefined) return false;
  const fields = site as Record<string, unknown>;
  for (const [key, value] of Object.entries(where)) {
    if (fields[key] !== value) return false;
  }
  return true;
}

function matches(text: string, find: string, match: Api2TextMatch): boolean {
  if (match === "substring") return text.includes(find);
  if (match === "prefix") return text.startsWith(find);
  return text === find;
}

function spend(budget: { remaining: number }, work: number): boolean {
  budget.remaining -= work;
  return budget.remaining >= 0;
}

function rewrite(text: string, find: string, replace: string, match: Api2TextMatch, budget: { remaining: number }): string | null {
  if (!spend(budget, text.length + find.length + replace.length)) return null;
  let count = 0;
  if (match === "substring") {
    for (let at = text.indexOf(find); at !== -1; at = text.indexOf(find, at + find.length)) {
      count += 1;
      if (text.length + count * (replace.length - find.length) > API2_POLICY_LIMITS.output) return null;
    }
  } else if (matches(text, find, match)) count = 1;
  if (count === 0) return text;
  const length = text.length + count * (replace.length - find.length);
  /* The host cannot interrupt a table, so allocation and total work need bounds before replacement. */
  if (length > API2_POLICY_LIMITS.output || !spend(budget, length)) return null;
  if (match === "substring") return text.split(find).join(replace);
  if (match === "prefix") return replace + text.slice(find.length);
  return replace;
}

function applyRules(rules: readonly Api2TextRule[], text: string, site?: object): string {
  if (text.length > API2_POLICY_LIMITS.output) return text;
  const budget = { remaining: API2_POLICY_LIMITS.work };
  let out = text;
  for (const rule of rules) {
    if (!siteMatches(rule.where, site)) continue;
    const next = rewrite(out, rule.find, rule.replace, rule.match ?? "exact", budget);
    if (next === null) return text;
    out = next;
  }
  return out;
}

/** A text-rewrite kind: a list of Api2TextRule for one hook, with the site fields its `where` may name. */
function textKind(
  name: Api2PolicyName,
  hook: Api2HookName,
  summary: string,
  capability: string,
  where: readonly string[],
  install: (rules: readonly Api2TextRule[], hooks: Api2Hooks) => void,
): Api2PolicyKind {
  return {
    name,
    summary,
    capability,
    target: { hook },
    check(value) {
      const problem = listProblem(name, value);
      if (problem) return problem;
      const rules = value as readonly unknown[];
      for (let i = 0; i < rules.length; i += 1) {
        const rule = ruleProblem(name, i, rules[i], false, where);
        if (rule) return rule;
      }
      return null;
    },
    apply(value, out) {
      const rules = value as readonly Api2TextRule[];
      if (rules.length > 0) install(rules, out.hooks);
    },
  };
}

/** A switch kind: true installs a hook that answers true. */
function switchKind(name: Api2PolicyName, hook: "saveNoiseScent" | "shapeLearnObviousFlagsDirectly", summary: string, capability: string): Api2PolicyKind {
  return {
    name,
    summary,
    capability,
    target: { hook },
    check: (value) => (typeof value === "boolean" ? null : `${name} is true or false`),
    apply(value, out) {
      if (value === true) out.hooks[hook] = () => true;
    },
  };
}

/** A registration switch: true asks the host to install the game's own rule for it. */
function registrationSwitch(name: "statusTerrainFromMemory" | "projectionRadiusClamp" | "levelRevisitTracking" | "forcedDescentStairs" | "missileCritFromState" | "classicSearch" | "forceFromBlastCenter" | "forgetUnlitImpassableTerrain" | "monsterLoreCompleteness" | "monsterOwnDropThefts", summary: string, capability: string): Api2PolicyKind {
  return {
    name,
    summary,
    capability,
    target: { registration: name },
    check: (value) => (typeof value === "boolean" ? null : `${name} is true or false`),
    apply(value, out) {
      if (value === true) out.registrations[name] = true;
    },
  };
}

const LIST_KEYS: readonly string[] = ["dy", "-dy", "dx", "-dx"];

/**
 * Every kind of policy table, in the order the host applies them. Adding a
 * kind: add its member to `Api2Policies`, add an entry here, test it in
 * policies.test.ts, and list it under Policy tables in docs/modding/API2.md.
 */
export const API2_POLICY_KINDS: readonly Api2PolicyKind[] = Object.freeze([
  {
    name: "birthOptionAnnotations",
    capability: "registry:ui-entry",
    summary: "Marks birth option rows and explains the selected one.",
    target: { hook: "birthOptionAnnotation" },
    check(value) {
      if (!Array.isArray(value) || value.length > 64) return "birthOptionAnnotations lists at most 64 rows";
      for (const row of value as unknown[]) {
        if (!isRecord(row)) return "birthOptionAnnotations rows are objects";
        const extra = unknownField("birthOptionAnnotations", row, ["name", "mark", "hint"]);
        if (extra) return extra;
        if (typeof row["name"] !== "string" || !/^birth_[a-z_]+$/u.test(row["name"]) || row["name"].length > 64) return "birthOptionAnnotations names a birth option";
        for (const [key, limit] of [["mark", 8], ["hint", 120]] as const) {
          const text = row[key];
          if (text !== undefined && (typeof text !== "string" || text.length < 1 || text.length > limit || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(text))) return `birthOptionAnnotations.${key} is plain text of 1 to ${String(limit)} characters`;
        }
        if (row["mark"] === undefined && row["hint"] === undefined) return "birthOptionAnnotations rows need a mark or hint";
      }
      return null;
    },
    apply(value, out) {
      const rows = value as NonNullable<Api2Policies["birthOptionAnnotations"]>;
      if (rows.length) out.hooks.birthOptionAnnotation = (option) => rows.findLast((row) => row.name === option.name) ?? null;
    },
  },
  {
    name: "birthConfirmOptions",
    capability: "registry:ui-entry",
    summary: "Lists every changed birth option with its default before play.",
    target: { hook: "birthConfirmOptions" },
    check: (value) => typeof value === "boolean" ? null : "birthConfirmOptions is true or false",
    apply(value, out) { if (value === true) out.hooks.birthConfirmOptions = () => true; },
  },
  {
    name: "loadRehydration",
    capability: "registry:rune",
    summary: "Restores learned object knowledge and rebuilds missing noise from saved history on load.",
    target: { registration: "loadRehydration" },
    check(value) {
      if (!isRecord(value)) return "loadRehydration is an object";
      const extra = unknownField("loadRehydration", value, ["objectKnowledge", "noise"]);
      if (extra) return extra;
      return value["objectKnowledge"] === true && value["noise"] === "restoreOrRebuild"
        ? null : "loadRehydration requires objectKnowledge true and noise restoreOrRebuild";
    },
    apply(_value, out) { out.registrations.loadRehydration = { objectKnowledge: true, noise: "restoreOrRebuild" }; },
  },
  {
    name: "experienceUpdates",
    capability: "registry:command",
    summary: "Updates derived experience state only when the current level changes.",
    target: { registration: "experienceUpdates" },
    check: (value) => value === "levelChangeOnly" ? null : "experienceUpdates is levelChangeOnly",
    apply(_value, out) { out.registrations.experienceUpdates = "levelChangeOnly"; },
  },
  {
    name: "flagIntersectionResult",
    capability: "registry:rune",
    summary: "Reports whether a flag intersection removed bits.",
    target: { registration: "flagIntersectionResult" },
    check: (value) => value === "removedBits" ? null : "flagIntersectionResult is removedBits",
    apply(_value, out) { out.registrations.flagIntersectionResult = "removedBits"; },
  },
  {
    name: "birthConfirmNote",
    capability: "registry:ui-entry",
    summary: "Adds a plain note the player acknowledges before a character starts.",
    target: { hook: "birthConfirmNote" },
    check(value) {
      return typeof value === "string" && value.length >= 1 && value.length <= 160 && !/[\p{Cc}\p{Zl}\p{Zp}]/u.test(value)
        ? null : "birthConfirmNote is plain text of 1 to 160 characters without control characters";
    },
    apply(value, out) { out.hooks.birthConfirmNote = () => value as string; },
  },
  {
    name: "runEndLine",
    capability: "registry:ui-entry",
    summary: "Adds one deterministic plain line to end screens and character dumps.",
    target: { hook: "runEndLine" },
    check(value) {
      if (!Array.isArray(value) || value.length < 1 || value.length > 256 || value.some((v) => typeof v !== "string" || v.length < 1 || v.length > 72 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(v))) {
        return "runEndLine is a list of 1 to 256 plain lines of 1 to 72 characters without control characters";
      }
      return null;
    },
    apply(value, out) {
      const lines = [...value as readonly string[]];
      out.hooks.runEndLine = (facts) => {
        let hash = 2166136261;
        for (const char of JSON.stringify([facts.outcome, facts.name, facts.turn, facts.seed ?? null])) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
        return lines[hash % lines.length]!;
      };
    },
  },
  {
    name: "messagePauseAfter",
    capability: "registry:message",
    summary: "Requests a pause after messages that start with listed literal prefixes.",
    target: { hook: "messagePauseAfter" },
    check(value) {
      if (!Array.isArray(value) || value.length > 256 || value.some((v) => typeof v !== "string" || v.length < 1 || v.length > 256)) {
        return "messagePauseAfter is a list of 0 to 256 literal prefixes of 1 to 256 characters";
      }
      return null;
    },
    apply(value, out) {
      const prefixes = [...value as readonly string[]];
      if (prefixes.length) out.hooks.messagePauseAfter = (raw) => prefixes.some((prefix) => raw.startsWith(prefix));
    },
  },
  {
    name: "monsterArcheryFrequency",
    capability: "registry:monster",
    summary: "Chooses how often a monster with archery spells must shoot to prefer range.",
    target: { registration: "monsterArcheryFrequency" },
    check(value) {
      if (!isRecord(value)) return "monsterArcheryFrequency is an object";
      const extra = unknownField("monsterArcheryFrequency", value, ["greaterThan"]);
      if (extra) return extra;
      if (!isInt(value["greaterThan"], 0, 100)) return "monsterArcheryFrequency.greaterThan is a whole number from 0 to 100";
      return null;
    },
    apply(value, out) {
      out.registrations.monsterArcheryFrequency = value as Api2MonsterArcheryFrequencyPolicy;
    },
  },
  {
    name: "trapAllocation",
    capability: "registry:room",
    summary: "Sets the general trap count and room or corridor placement on classic levels.",
    target: { registration: "trapAllocation" },
    check(value) {
      if (!isRecord(value)) return "trapAllocation is an object";
      const extra = unknownField("trapAllocation", value, ["kind", "count", "placement"]);
      if (extra) return extra;
      if (value["kind"] !== "trap-allocation") return 'trapAllocation.kind is "trap-allocation"';
      if (!["rooms", "corridors", "both"].includes(value["placement"] as string)) return 'trapAllocation.placement is "rooms", "corridors", or "both"';
      const count = value["count"];
      if (!isRecord(count)) return "trapAllocation.count is an object";
      const unknown = unknownField("trapAllocation.count", count, ["depthDivisor", "min", "max", "divisor"]);
      if (unknown) return unknown;
      for (const field of ["depthDivisor", "min", "max", "divisor"]) {
        if (!isInt(count[field], 1, 256)) return "trapAllocation.count." + field + " is a whole number from 1 to 256";
      }
      if ((count["min"] as number) > (count["max"] as number)) return "trapAllocation.count.min must not exceed max";
      return null;
    },
    apply(value, out) {
      const policy = value as Api2TrapAllocationPolicy;
      out.registrations.trapAllocation = { ...policy, count: { ...policy.count } };
    },
  },
  {
    name: "randartSetSize",
    capability: "registry:randart-size",
    summary: "Sets the size of the random artifact set for new characters.",
    target: { registration: "randartSetSize" },
    check(value) {
      if (!isRecord(value)) return "randartSetSize is an object";
      const extra = unknownField("randartSetSize", value, ["multiplier"]);
      if (extra) return extra;
      if (typeof value["multiplier"] !== "number" || !Number.isFinite(value["multiplier"]) || value["multiplier"] <= 0) return "randartSetSize.multiplier is a finite number greater than 0";
      return null;
    },
    apply(value, out) {
      out.registrations.randartSetSize = { multiplier: Math.max(0.25, Math.min(4, (value as Api2RandartSetSizePolicy).multiplier)) };
    },
  },
  {
    name: "prefErrors",
    capability: "registry:ui-entry",
    summary: "Chooses whether preference loading continues after an error.",
    target: { registration: "prefErrors" },
    check(value) {
      if (!isRecord(value)) return "prefErrors is an object";
      const extra = unknownField("prefErrors", value, ["kind", "continueAfterError", "reportLimit"]);
      if (extra) return extra;
      if (value["kind"] !== "pref-errors") return "prefErrors.kind is \"pref-errors\"";
      if (typeof value["continueAfterError"] !== "boolean") return "prefErrors.continueAfterError is true or false";
      if (!isInt(value["reportLimit"], 0, 1000)) return "prefErrors.reportLimit is a whole number from 0 to 1000";
      return null;
    },
    apply(value, out) {
      out.registrations.prefErrors = value as Api2PrefErrorsPolicy;
    },
  },
  {
    name: "startingOptions",
    capability: "registry:ui-entry",
    summary: "Applies saved option choices to a new character.",
    target: { registration: "startingOptions" },
    check(value) {
      if (!isRecord(value)) return "startingOptions is an object";
      const extra = unknownField("startingOptions", value, ["kind", "values", "hitpointWarn", "delayFactor", "lazymoveDelay"]);
      if (extra) return extra;
      if (value["kind"] !== "starting-options") return "startingOptions.kind is \"starting-options\"";
      const values = value["values"];
      if (!isRecord(values)) return "startingOptions.values is an object";
      const entries = Object.entries(values);
      if (entries.length > 512) return "startingOptions.values has at most 512 options";
      for (const [name, enabled] of entries) {
        if (name.length === 0 || name.length > 128) return "startingOptions.values has option names of 1 to 128 characters";
        if (typeof enabled !== "boolean") return `startingOptions.values.${name} is true or false`;
      }
      for (const [field, max] of [["hitpointWarn", 9], ["delayFactor", 255], ["lazymoveDelay", 255]] as const) {
        if (value[field] !== undefined && !isInt(value[field], 0, max)) return `startingOptions.${field} is a whole number from 0 to ${String(max)}`;
      }
      return null;
    },
    apply(value, out) {
      out.registrations.startingOptions = value as Api2StartingOptionsPolicy;
    },
  },
  {
    name: "ignore",
    capability: "registry:ui-entry",
    summary: "Ignores matching items while preserving prior ignore choices.",
    target: { registration: "ignore" },
    check(value) {
      if (!Array.isArray(value) || value.length === 0 || value.length > 16) return "ignore lists 1 to 16 entries";
      for (let index = 0; index < value.length; index += 1) {
        const entry: unknown = value[index];
        const at = `ignore[${String(index)}]`;
        if (!isRecord(entry)) return `${at} is an object`;
        const extra = unknownField(at, entry, ["tval", "kindNameContains", "ignore"]);
        if (extra) return extra;
        if (entry["tval"] !== "light") return `${at}.tval is "light"`;
        if (entry["kindNameContains"] !== "Torch" && entry["kindNameContains"] !== "Lantern") return `${at}.kindNameContains is "Torch" or "Lantern"`;
        if (entry["ignore"] !== true) return `${at}.ignore is true`;
      }
      return null;
    },
    apply(value, out) {
      out.registrations.ignore = value as readonly Api2IgnorePolicyEntry[];
    },
  },
  {
    name: "displayOptions",
    capability: "registry:ui-entry",
    summary: "Chooses store and monster-list display options.",
    target: { registration: "displayOptions" },
    check(value) {
      if (!isRecord(value)) return "displayOptions is an object";
      const extra = unknownField("displayOptions", value, ["kind", "storeItemNameEllipsis", "storeSelectionDescription", "monsterListColorKey"]);
      if (extra) return extra;
      if (value["kind"] !== "display-options") return "displayOptions.kind is \"display-options\"";
      for (const field of ["storeItemNameEllipsis", "storeSelectionDescription", "monsterListColorKey"] as const) {
        if (typeof value[field] !== "boolean") return `displayOptions.${field} is true or false`;
      }
      return null;
    },
    apply(value, out) {
      out.registrations.displayOptions = value as Api2DisplayOptionsPolicy;
    },
  },
  {
    name: "purgeInput",
    capability: "registry:command",
    summary: "Sends Escape cancellations on a fresh dedicated key press.",
    target: { registration: "purgeInput" },
    check(value) {
      if (!isRecord(value)) return "purgeInput is an object";
      const extra = unknownField("purgeInput", value, ["kind", "trigger", "modifiers", "freshOnly", "escapeCount"]);
      if (extra) return extra;
      if (value["kind"] !== "purge-input") return "purgeInput.kind is \"purge-input\"";
      if (value["trigger"] !== "F2") return "purgeInput.trigger is \"F2\"";
      if (!Array.isArray(value["modifiers"]) || value["modifiers"].length !== 0) return "purgeInput.modifiers is an empty list";
      if (value["freshOnly"] !== true) return "purgeInput.freshOnly is true";
      if (!isInt(value["escapeCount"], 1, 10)) return "purgeInput.escapeCount is a whole number from 1 to 10";
      return null;
    },
    apply(value, out) {
      out.registrations.purgeInput = value as Api2PurgeInputPolicy;
    },
  },
  {
    name: "walkBlockedByDiggable",
    capability: "registry:command",
    summary: "Attempts one tunnel when a walk meets known diggable rock.",
    target: { registration: "walkBlockedByDiggable" },
    check(value) {
      if (!isRecord(value)) return "walkBlockedByDiggable is an object";
      const extra = unknownField("walkBlockedByDiggable", value, ["kind", "attempt", "energy", "step"]);
      if (extra) return extra;
      if (value["kind"] !== "walk-blocked-by-diggable") return "walkBlockedByDiggable.kind is \"walk-blocked-by-diggable\"";
      if (value["attempt"] !== "tunnel") return "walkBlockedByDiggable.attempt is \"tunnel\"";
      if (value["energy"] !== "move") return "walkBlockedByDiggable.energy is \"move\"";
      if (value["step"] !== false) return "walkBlockedByDiggable.step is false";
      return null;
    },
    apply(value, out) {
      out.registrations.walkBlockedByDiggable = value as Api2WalkBlockedByDiggablePolicy;
    },
  },
  textKind("messageText", "messageText", "Rewrites message-line text.", "registry:message", [], (rules, hooks) => {
    hooks.messageText = (raw: string) => applyRules(rules, raw);
  }),
  textKind("screenText", "screenText", "Rewrites text on the game's screens.", "registry:ui-entry", ["screen", "part", "column"], (rules, hooks) => {
    hooks.screenText = (raw: string, site: Api2ScreenTextSite) => applyRules(rules, raw, site);
  }),
  textKind("helpText", "helpText", "Rewrites grouped raw help and reflows its paragraphs.", "registry:ui-entry", ["screen", "kind", "index"], (rules, hooks) => {
    hooks.helpText = (raw: string, site: Api2HelpTextSite) => applyRules(rules, raw, site);
  }),
  textKind("characterBackground", "characterBackground", "Rewrites a new character's background text.", "registry:message", [], (rules, hooks) => {
    hooks.characterBackground = (text: string) => applyRules(rules, text);
  }),
  textKind("objectInfoText", "objectInfoText", "Rewrites object description text.", "registry:effect-info", ["section", "tval", "kind", "aware"], (rules, hooks) => {
    hooks.objectInfoText = (text: string, site: Api2ObjectInfoTextSite) => applyRules(rules, text, site);
  }),
  textKind(
    "effectIntro",
    "effectIntro",
    "Rewrites the line that introduces an effect's description.",
    "registry:effect-info",
    ["effect", "itemClass", "aimed", "activation", "describedActivation"],
    (rules, hooks) => {
      hooks.effectIntro = (facts: Api2EffectIntro) => applyRules(rules, facts.text, facts);
    },
  ),
  {
    name: "historyAdd",
    capability: "registry:message",
    summary: "Rewrites or drops character history entries as they are added.",
    target: { hook: "historyAdd" },
    check(value) {
      const problem = listProblem("historyAdd", value);
      if (problem) return problem;
      const rules = value as readonly unknown[];
      for (let i = 0; i < rules.length; i += 1) {
        const rule = ruleProblem("historyAdd", i, rules[i], true, ["type", "duplicate"]);
        if (rule) return rule;
      }
      return null;
    },
    apply(value, out) {
      const rules = value as readonly Api2HistoryRule[];
      if (rules.length === 0) return;
      out.hooks.historyAdd = (entry: Api2HistoryAdd): Api2HistoryDecision => {
        if (entry.what.length > API2_POLICY_LIMITS.output) return { keep: true };
        const budget = { remaining: API2_POLICY_LIMITS.work };
        let what = entry.what;
        for (const rule of rules) {
          if (!siteMatches(rule.where, entry)) continue;
          const match = rule.match ?? "exact";
          if (rule.drop === true) {
            if (!spend(budget, what.length + rule.find.length)) return { keep: true };
            if (matches(what, rule.find, match)) return { keep: false };
            continue;
          }
          const next = rewrite(what, rule.find, rule.replace ?? "", match, budget);
          if (next === null) return { keep: true };
          what = next;
        }
        return what === entry.what ? { keep: true } : { keep: true, what };
      };
    },
  },
  textKind("historyDisplay", "historyDisplay", "Rewrites history entries where they are shown.", "registry:message", ["type"], (rules, hooks) => {
    hooks.historyDisplay = (entry: Api2HistoryDisplay) => applyRules(rules, entry.what, entry);
  }),
  {
    name: "objectListOrder",
    capability: "registry:tval",
    summary: "Orders floor-list entries that are otherwise level.",
    target: { hook: "objectListTiebreak" },
    check(value) {
      if (!Array.isArray(value)) return "objectListOrder is a list";
      if (value.length === 0 || value.length > LIST_KEYS.length) return `objectListOrder lists 1 to ${String(LIST_KEYS.length)} keys`;
      const seen = new Set<string>();
      for (const key of value) {
        if (typeof key !== "string" || !LIST_KEYS.includes(key)) return `objectListOrder keys are ${LIST_KEYS.join(", ")}`;
        const axis = key.replace("-", "");
        if (seen.has(axis)) return `objectListOrder names ${axis} twice`;
        seen.add(axis);
      }
      return null;
    },
    apply(value, out) {
      const order = value as readonly Api2ObjectListKey[];
      out.hooks.objectListTiebreak = (a: Api2ListOffset, b: Api2ListOffset): number => {
        for (const key of order) {
          const descending = key.startsWith("-");
          const axis = (descending ? key.slice(1) : key) as "dy" | "dx";
          const diff = a[axis] - b[axis];
          if (diff !== 0) return descending ? -diff : diff;
        }
        return 0;
      };
    },
  },
  switchKind("saveNoiseScent", "saveNoiseScent", "Keeps monster noise and scent in the save.", "registry:monster"),
  switchKind("shapeLearnObviousFlagsDirectly", "shapeLearnObviousFlagsDirectly", "Lets a shapechange teach its obvious flags directly.", "registry:rune"),
  {
    name: "cursedLightRadius",
    capability: "registry:ui-entry",
    summary: "Removes the light radius of cursed or sticky light sources, or only of those with a LIGHT_CURSE marker.",
    target: { hook: "cursedLightRadius" },
    check(value) {
      if (typeof value === "boolean") return null;
      if (!isRecord(value) || value["marker"] !== "LIGHT_CURSE") return 'cursedLightRadius is true or false, or { marker: "LIGHT_CURSE" }';
      return unknownField("cursedLightRadius", value, ["marker"]);
    },
    apply(value, out) {
      if (value === true) out.hooks.cursedLightRadius = () => true;
      else if (isRecord(value)) out.hooks.cursedLightRadius = () => ({ marker: "LIGHT_CURSE" });
    },
  },
  {
    name: "completeRestEffects",
    capability: "registry:command",
    summary: "Names the timed effects a complete rest waits out.",
    target: { hook: "completeRestEffects" },
    check(value) {
      if (!Array.isArray(value)) return "completeRestEffects is a list";
      if (value.length > 64) return "completeRestEffects lists at most 64 names";
      const seen = new Set<string>();
      for (const name of value) {
        if (typeof name !== "string" || name.length > 64 || !/^[A-Za-z][A-Za-z0-9_]*$/u.test(name)) {
          return "completeRestEffects names are timed-effect ids";
        }
        const key = name.toLowerCase();
        if (seen.has(key)) return `completeRestEffects names ${name} twice`;
        seen.add(key);
      }
      return null;
    },
    apply(value, out) {
      const names = (value as readonly string[]).slice();
      out.hooks.completeRestEffects = () => names.slice();
    },
  },
  registrationSwitch("monsterOwnDropThefts", "Counts only a monster's own stolen drops and saturates thefts at 65535.", "registry:monster"),
  registrationSwitch("monsterLoreCompleteness", "Uses upstream lore masks, completeness checks, and first-sight learning.", "registry:monster"),
  registrationSwitch("forgetUnlitImpassableTerrain", "Forgets remembered impassable terrain without light, except with UNLIGHT.", "registry:projection"),
  registrationSwitch("classicSearch", "Enables host-owned classic searches and continuous search mode.", "registry:command"),
  registrationSwitch("statusTerrainFromMemory", "Uses remembered terrain, traps, and feature mimics for the status line's terrain entry.", "registry:ui-entry"),
  registrationSwitch("missileCritFromState", "Uses computed state for missile critical inputs in item information.", "registry:effect-info"),
  registrationSwitch("forcedDescentStairs", "Prevents new up stairs under forced descent and keeps seeded connectors.", "registry:room"),
  registrationSwitch("forceFromBlastCenter", "Applies FORCE thrust from the blast centre, including coincident targets.", "registry:projection"),
  registrationSwitch("projectionRadiusClamp", "Holds a blast's radius at the game's maximum projection range.", "registry:projection"),
  registrationSwitch("levelRevisitTracking", "Clears the noise and ages the scent of a level that comes back after being put aside.", "registry:monster"),
  {
    name: "storeDiscountRoll",
    capability: "registry:store",
    summary: "Gives store stock a rolled discount.",
    target: { registration: "discountRoll" },
    check(value) {
      if (!isRecord(value)) return "storeDiscountRoll is an object";
      const unknown = unknownField("storeDiscountRoll", value, ["minCost", "tiers"]);
      if (unknown) return unknown;
      if (value["minCost"] !== undefined && !isInt(value["minCost"], 0, 1_000_000_000)) return "storeDiscountRoll.minCost is a whole number of 0 or more";
      const tiers = value["tiers"];
      if (!Array.isArray(tiers) || tiers.length === 0 || tiers.length > API2_POLICY_LIMITS.tiers) {
        return `storeDiscountRoll.tiers lists 1 to ${String(API2_POLICY_LIMITS.tiers)} tiers`;
      }
      for (let i = 0; i < tiers.length; i += 1) {
        const at = `storeDiscountRoll.tiers[${String(i)}]`;
        const tier: unknown = tiers[i];
        if (!isRecord(tier)) return `${at} is not an object`;
        const extra = unknownField(at, tier, ["oneIn", "percent"]);
        if (extra) return extra;
        if (!isInt(tier["oneIn"], 1, 1_000_000)) return `${at}.oneIn is a whole number from 1 to 1000000`;
        if (!isInt(tier["percent"], 1, 99)) return `${at}.percent is a whole number from 1 to 99`;
      }
      return null;
    },
    apply(value, out) {
      const policy = value as Api2DiscountRollPolicy;
      const minCost = policy.minCost ?? 0;
      const tiers = policy.tiers;
      out.registrations.discountRoll = (roll) => {
        if (roll.cost < minCost) return 0;
        for (const tier of tiers) if (roll.oneIn(tier.oneIn)) return tier.percent;
        return 0;
      };
    },
  },
  {
    name: "storeAllocationExclude",
    capability: "registry:store",
    summary: "Keeps chosen object kinds out of random store stock, including the black market.",
    target: { registration: "storeAllocationExclude" },
    check(value) {
      if (!Array.isArray(value) || value.length > 256) return "storeAllocationExclude lists at most 256 object selectors";
      for (const selector of value as unknown[]) {
        if (!isRecord(selector)) return "storeAllocationExclude selectors are objects";
        const extra = unknownField("storeAllocationExclude", selector, ["file", "key"]);
        if (extra) return extra;
        if (selector["file"] !== "object" || typeof selector["key"] !== "string" || selector["key"].length < 1 || selector["key"].length > 160 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(selector["key"])) return "storeAllocationExclude needs object content keys of 1 to 160 plain characters";
      }
      return null;
    },
    apply(value, out) {
      const selectors = value as Api2StoreAllocationExcludePolicy;
      if (selectors.length) out.registrations.storeAllocationExclude = selectors.map((selector) => ({ ...selector }));
    },
  },
  {
    name: "valueFloor",
    capability: "registry:tval",
    summary: "Floors enhanced armor prices at the cheapest plain kind with greater armor class.",
    target: { registration: "valueFloor" },
    check(value) {
      if (!isRecord(value)) return "valueFloor is an object";
      const extra = unknownField("valueFloor", value, ["kind", "tvals", "appliesTo", "comparison", "price"]);
      if (extra) return extra;
      for (const [field, expected] of Object.entries({
        kind: "valueFloor", appliesTo: "egoOrPositiveToA",
        comparison: "cheapestPlainSameTvalWithStrictlyGreaterAc", price: "objectValueReal",
      })) {
        if (value[field] !== expected) return `valueFloor.${field} is "${expected}"`;
      }
      const tvals = value["tvals"];
      if (!Array.isArray(tvals) || tvals.length === 0 || tvals.length > API2_POLICY_LIMITS.rules) {
        return "valueFloor.tvals lists 1 to 256 item class indices";
      }
      if (!tvals.every((tval) => isInt(tval, 0, 100_000))) return "valueFloor.tvals holds whole numbers from 0 to 100000";
      if (new Set(tvals).size !== tvals.length) return "valueFloor.tvals has no duplicate indices";
      return null;
    },
    apply(value, out) {
      out.registrations.valueFloor = value as Api2ValueFloorPolicy;
    },
  },
  {
    name: "tileMap",
    capability: "registry:tiles",
    summary: "Supplies tiles for monsters and objects the tile pack does not draw.",
    target: { registration: "tileFiller" },
    check(value) {
      const problem = listProblem("tileMap", value);
      if (problem) return problem;
      const rules = value as readonly unknown[];
      for (let i = 0; i < rules.length; i += 1) {
        const at = `tileMap[${String(i)}]`;
        const rule = rules[i];
        if (!isRecord(rule)) return `${at} is not an object`;
        const unknown = unknownField(at, rule, ["monster", "object", "like", "cell", "hue", "packs"]);
        if (unknown) return unknown;
        const sorts = ["monster", "object"].filter((key) => rule[key] !== undefined);
        if (sorts.length !== 1) return `${at} names exactly one of monster and object`;
        if (!isInt(rule[sorts[0] ?? ""], 0, 100_000)) return `${at}.${sorts[0] ?? ""} is an index of 0 or more`;
        if ((rule["like"] === undefined) === (rule["cell"] === undefined)) return `${at} names exactly one of like and cell`;
        if (rule["like"] !== undefined && !isInt(rule["like"], 0, 100_000)) return `${at}.like is an index of 0 or more`;
        if (rule["cell"] !== undefined) {
          const cell = rule["cell"];
          if (!Array.isArray(cell) || cell.length !== 2 || !cell.every((n) => isInt(n, 0, 127))) return `${at}.cell is [column, row], each a whole number from 0 to 127`;
          if (rule["hue"] !== undefined) return `${at}.cell cannot be turned by a hue`;
          if (rule["packs"] === undefined) return `${at}.cell needs the packs it names cells of`;
        }
        if (rule["hue"] !== undefined && !isInt(rule["hue"], 1, 359)) return `${at}.hue is a whole number of degrees from 1 to 359`;
        const packs = rule["packs"];
        if (packs !== undefined) {
          if (!Array.isArray(packs) || packs.length === 0 || packs.length > 64) return `${at}.packs lists 1 to 64 pack ids`;
          if (!packs.every((id) => typeof id === "string" && id.length > 0 && id.length <= 256)) return `${at}.packs holds pack ids`;
        }
      }
      return null;
    },
    apply(value, out) {
      const rules = value as readonly Api2TileRule[];
      if (rules.length === 0) return;
      out.registrations.tileFiller = (fill) => {
        for (const rule of rules) {
          if (rule.packs !== undefined && !rule.packs.includes(fill.pack.id)) continue;
          const monster = rule.monster !== undefined;
          if (rule.cell !== undefined) {
            /* A tile sheet draws the cell its (attr, char) pair names: 0x80 plus the row, 0x80 plus the column. */
            if (fill.pack.engine !== "tilesheet") continue;
            const cell = { attr: 0x80 | rule.cell[1], char: 0x80 | rule.cell[0] };
            if (monster) fill.fillMonster(rule.monster ?? 0, cell);
            else fill.fillObject(rule.object ?? 0, cell);
            continue;
          }
          const like = rule.like ?? 0;
          const donor = monster ? fill.monsterTile(like) : fill.objectTile(like);
          if (donor === null) continue;
          const tile = rule.hue === undefined ? donor : fill.derive(donor, rule.hue);
          if (tile === null) continue;
          if (monster) fill.fillMonster(rule.monster ?? 0, tile);
          else fill.fillObject(rule.object ?? 0, tile);
        }
      };
    },
  },
]);

/** Every policy table name, in `API2_POLICY_KINDS` order. */
export const API2_POLICY_NAMES: readonly Api2PolicyName[] = Object.freeze(API2_POLICY_KINDS.map((kind) => kind.name));

const KIND_BY_NAME: ReadonlyMap<string, Api2PolicyKind> = new Map(API2_POLICY_KINDS.map((kind) => [kind.name, kind]));

/**
 * Why `value` is not a valid policy declaration, or null when it is. Unknown
 * tables and fields are refused, so a misspelling is reported rather than
 * silently doing nothing.
 */
export function checkApi2Policies(value: unknown): string | null {
  if (!isRecord(value)) return "policies are an object of tables";
  for (const [name, table] of Object.entries(value)) {
    const kind = KIND_BY_NAME.get(name);
    if (!kind) return `there is no policy table "${name}"`;
    if (table === undefined) continue;
    const problem = kind.check(table);
    if (problem) return problem;
  }
  return null;
}

/**
 * The hooks and registrations a set of valid policy tables stands for. A
 * table that is absent or empty gives nothing, and a switch that is false
 * gives nothing either. The tables are copied, so a later change to the
 * object passed in changes nothing.
 */
export function api2PolicyEffects(policies: Api2Policies, granted: (capability: string) => boolean = () => true): Api2PolicyEffects {
  const p = JSON.parse(JSON.stringify(policies)) as Record<string, unknown>;
  const out = { hooks: {} as Api2Hooks, registrations: {} as Api2PolicyRegistrations };
  for (const kind of API2_POLICY_KINDS) {
    const table = p[kind.name];
    if (table !== undefined && granted(kind.capability)) kind.apply(table, out);
  }
  return out;
}

/** The hooks a set of valid policy tables stands for (`api2PolicyEffects`, less its registrations). */
export function api2PoliciesToHooks(policies: Api2Policies): Api2Hooks {
  return api2PolicyEffects(policies).hooks;
}
