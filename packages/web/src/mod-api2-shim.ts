/**
 * API 2 mods on the API 1 loader, and the map from one API to the other.
 *
 * The loader still takes API 1 plugins only: `validateModPlugin` checks an
 * integer `api`, and the register loop hands each plugin an API 1 context.
 * `api2Plugin` wraps an API 2 definition as an API 1 plugin, so an API 2 mod
 * runs through the same loader, the same capability grants and the same
 * guarded hook composition, and an API 1 plugin keeps running exactly as it
 * did. A Worker mod runs the same definition behind the Worker broker
 * (mod-worker/host.ts), which shares `checkApi2Definition` and the policy
 * interpreter with this module.
 *
 * `API1_CONTEXT_MAP` names, for every member of the API 1 context, where its
 * job lives in API 2, or why it has no API 2 form.
 */

import type { ControllerKeyPress, DiscountRollHandler, GameObject, ModHooks, PlayerTileProvider, ModPluginContext, StoreAllocationFilter, TvalValueAdjustContext, TvalValueAdjustHandler } from "@rpgm-tools/neo-angband-core";
import { MOD_HOOK_FOLDS, inputToken, movementTunnelTest, objectValueReal, prefErrorPolicy, setPrefErrorPolicy, tokenIsCurrent, tunnelAux, tvalFindName, TV, type CaveCmdDeps, type GameState, type PlayerCommand, type PrefErrorPolicy } from "@rpgm-tools/neo-angband-core";
import {
  api2PolicyEffects,
  apiRangeVerdict,
  checkApi2Policies,
  recordKey,
  type Api2HookName,
  type Api2Hooks,
  type Api2ModDefinition,
  type Api2Policies,
  type Api2PolicyRegistrations,
  type Api2StoreNegotiationHandler,
  type ModApi2,
  type Api2IgnorePolicyEntry,
  type Api2DisplayOptionsPolicy,
  type Api2PurgeInputPolicy,
  type Api2StartingOptionsPolicy,
  type Api2PlayerTileProvider,
  type Api2TileFill,
  type Api2TileFiller,
  type JsonValue,
} from "@rpgm-tools/neo-angband-mod-sdk";
import { bootPhase } from "./presentation-phase";
import { api2Engine, createApi2Host, disposeApi2Host, type Api2HostOptions } from "./mod-api2-host";
import type { ModPlugin } from "./mod-plugin";
import { createIntentGate } from "./intent-gate";
import { gameplayIntents } from "./mod-gameplay-intents";
import { resolvedModSettings } from "./mod-settings-values";

/** The API 1 plugin version an API 2 mod presents to the loader. */
const SHIM_PLUGIN_API = 1;

/**
 * Why a candidate is not an API 2 definition this host can run, or null when
 * it is one. The `api` range is checked against this host's API 2 version.
 */
export function checkApi2Definition(candidate: unknown): string | null {
  if (candidate === null || typeof candidate !== "object") return "an API 2 mod default-exports an object";
  const d = candidate as Partial<Api2ModDefinition>;
  if (typeof d.api !== "string") return `an API 2 mod declares its "api" range as a string, such as ">=2.0.0 <3.0.0"`;
  const verdict = apiRangeVerdict(d.api);
  if (!verdict.ok) return `"api": "${d.api}" ${verdict.why}`;
  for (const member of ["hooks", "policies", "storeNegotiation", "start", "stop", "migrateBag", "controller", "armed", "birth", "onKey", "engineTiles"] as const) {
    if (d[member] !== undefined && typeof d[member] !== "function") return `${member} is not a function`;
  }
  if (d.onDeath !== undefined && d.onDeath !== "reincarnate" && d.onDeath !== "end") {
    return `onDeath is "reincarnate" or "end"`;
  }
  for (const slot of ["prefs", "install"] as const) if (d[slot] !== undefined) {
    const p = d[slot] as Partial<NonNullable<Api2ModDefinition["prefs"]>>;
    if (typeof p.version !== "number" || !Number.isInteger(p.version) || p.version < 1) {
      return `${slot}.version is a whole number from 1`;
    }
    if (typeof p.migrate !== "function") return `${slot}.migrate is not a function`;
  }
  if (d.presentation !== undefined) {
    if (d.presentation === null || typeof d.presentation !== "object") return "presentation is not an object";
    for (const member of ["menu", "screen", "hud", "birth", "frontend"] as const) {
      if (d.presentation[member] !== undefined && typeof d.presentation[member] !== "function") return `presentation.${member} is not a function`;
    }
  }
  if (d.actions !== undefined && (!Array.isArray(d.actions) || d.actions.some((action) =>
    !action || action.menu !== "core:game-menu" || typeof action.action !== "string" || typeof action.label !== "string" || typeof action.run !== "function"))) {
    return "actions must declare a Game-menu id, action, label and handler";
  }
  if (d.titleActions !== undefined && (!Array.isArray(d.titleActions) || d.titleActions.some((row) =>
    !row || typeof row.id !== "string" || typeof row.label !== "string" || typeof row.run !== "function"))) {
    return "titleActions must declare an id, label and handler";
  }
  if (d.hooks === undefined && d.policies === undefined && d.storeNegotiation === undefined && d.start === undefined && d.controller === undefined &&
    !d.presentation?.menu && !d.presentation?.screen && !d.presentation?.hud && !d.presentation?.birth && !d.presentation?.frontend && !d.birth && !d.actions?.length && !d.titleActions?.length) {
    return "an API 2 mod declares hooks, policies, start, controller or a combination";
  }
  return null;
}

/** A plain, frozen copy of a hook argument, so a mod holds data and never a live object. */
function plain<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  const copy = structuredClone(value);
  const freeze = (v: unknown): void => {
    if (v && typeof v === "object" && !Object.isFrozen(v)) {
      Object.freeze(v);
      for (const child of Object.values(v as Record<string, unknown>)) freeze(child);
    }
  };
  freeze(copy);
  return copy;
}

/**
 * The core hooks an API 2 hook set stands for. A hook the mod leaves out stays
 * absent, so it costs nothing and composes as no contribution at all.
 */
export function api2ToModHooks(hooks: Api2Hooks, granted: (capability: string) => boolean = () => true): ModHooks {
  const out: ModHooks = {};
  if (hooks.helpText) out.helpText = (text, site) => hooks.helpText!(text, plain(site));
  if (hooks.birthOptionHighlight) out.birthOptionHighlight = (option) => hooks.birthOptionHighlight!(plain(option));
  if (hooks.birthOptionAnnotation && granted("registry:ui-entry")) out.birthOptionAnnotation = (option) => hooks.birthOptionAnnotation!(plain(option));
  if (hooks.birthConfirmOptions && granted("registry:ui-entry")) out.birthConfirmOptions = (choice) => hooks.birthConfirmOptions!(plain(choice));
  if (hooks.birthConfirmNote) out.birthConfirmNote = (choice) => hooks.birthConfirmNote!(plain(choice));
  if (hooks.messagePauseAfter) out.messagePauseAfter = (raw) => hooks.messagePauseAfter!(raw);
  if (hooks.runEndLine) out.runEndLine = (report) => hooks.runEndLine!(plain(report));
  if (hooks.messageText) {
    const f = hooks.messageText.bind(hooks);
    out.messageText = (raw) => f(raw);
  }
  if (hooks.screenText) {
    const f = hooks.screenText.bind(hooks);
    out.screenText = (raw, site) => f(raw, plain(site));
  }
  if (hooks.characterBackground) {
    const f = hooks.characterBackground.bind(hooks);
    out.characterBackground = (text) => f(text);
  }
  if (hooks.objectInfoText) {
    const f = hooks.objectInfoText.bind(hooks);
    out.objectInfoText = (text, site) => f(text, plain(site));
  }
  if (hooks.effectIntro) {
    const f = hooks.effectIntro.bind(hooks);
    out.effectIntro = (intro) => f(plain(intro));
  }
  if (hooks.historyAdd) {
    const f = hooks.historyAdd.bind(hooks);
    /* API 1 hands one shared, writable entry down the chain; API 2 hands a
     * copy and takes a decision back, which is written onto the shared entry
     * so the contributors after this one see it as API 1 promises. */
    out.historyAdd = (entry) => {
      const decision = f(plain({
        what: entry.what,
        type: entry.type,
        duplicate: entry.duplicate,
        ...(entry.rawUserInput !== undefined ? { rawUserInput: entry.rawUserInput } : {}),
        ...(entry.expandUserInput ? { expandUserInput: true as const } : {}),
      }));
      if (typeof decision?.what === "string") entry.what = decision.what;
      if (decision?.expandUserInput === true) entry.expandUserInput = true;
      return decision?.keep !== false;
    };
  }
  if (hooks.historyDisplay) {
    const f = hooks.historyDisplay.bind(hooks);
    out.historyDisplay = (entry, playerName) => f(plain(entry), playerName);
  }
  if (hooks.objectListTiebreak) {
    const f = hooks.objectListTiebreak.bind(hooks);
    out.objectListTiebreak = (a, b) => f({ dy: a.dy, dx: a.dx }, { dy: b.dy, dx: b.dx });
  }
  if (hooks.saveNoiseScent) {
    const f = hooks.saveNoiseScent.bind(hooks);
    out.saveNoiseScent = () => f();
  }
  if (hooks.shapeLearnObviousFlagsDirectly) {
    const f = hooks.shapeLearnObviousFlagsDirectly.bind(hooks);
    out.shapeLearnObviousFlagsDirectly = () => f();
  }
  if (hooks.cursedLightRadius) {
    const f = hooks.cursedLightRadius.bind(hooks);
    out.cursedLightRadius = () => f();
  }
  if (hooks.completeRestEffects) {
    const f = hooks.completeRestEffects.bind(hooks);
    out.completeRestEffects = () => f();
  }
  if (hooks.optionsChanged) {
    const f = hooks.optionsChanged.bind(hooks);
    out.optionsChanged = (options) => f(plain(options));
  }
  if (hooks.abilityGained) {
    const f = hooks.abilityGained.bind(hooks);
    out.abilityGained = (ability) => f(plain(ability));
  }
  if (hooks.monsterBecameVisible) {
    const f = hooks.monsterBecameVisible.bind(hooks);
    out.monsterBecameVisible = (mon) => f(plain(mon));
  }
  if (hooks.artifactIdentified) {
    const f = hooks.artifactIdentified.bind(hooks);
    out.artifactIdentified = (found) => f(plain(found));
  }
  return out;
}

/**
 * A mod's policy tables as hooks, with its hook functions over them: a hook
 * function wins over the table for the same hook. Throws for tables that fail
 * `checkApi2Policies`, which the caller reports as it reports a throw from
 * `hooks`.
 */
export function mergePolicies(policies: unknown, hooks: Api2Hooks | undefined, granted: (capability: string) => boolean = () => true): Api2Hooks | undefined {
  if (policies === undefined || policies === null) return hooks;
  const problem = checkApi2Policies(policies);
  if (problem) throw new Error(`its policies are not valid: ${problem}`);
  const fromTables = api2PolicyEffects(policies as Api2Policies, granted).hooks;
  const merged: Record<string, unknown> = { ...fromTables };
  for (const [name, fn] of Object.entries(hooks ?? {})) if (typeof fn === "function") merged[name] = (fn as (...args: unknown[]) => unknown).bind(hooks);
  return merged as Api2Hooks;
}

/**
 * Where the host installs the registrations a mod's policy tables stand for:
 * the game's store behaviour and the mod's own slot in the tile registry. A
 * null target is one this game does not have, and its registrations are
 * skipped.
 */
export interface Api2PolicyTargets {
  readonly id?: string;
  readonly state?: GameState | null;
  readonly purgeInput?: {
    readonly display: { onKey(listener: (event: KeyboardEvent) => void): () => void };
    readonly isBindableTriggerKey: (trigger: string) => boolean;
    readonly keyRepeat: () => { readonly isRepeat: boolean } | null;
    readonly cancelInput: (escapeCount: number) => void;
  };
  readonly stores: {
    registerAllocationFilter?(handler: StoreAllocationFilter): void;
    allocationFilterHandler?(): StoreAllocationFilter | null;
    registerNegotiation?(handler: NonNullable<Api2PolicyRegistrations["negotiateStore"]>): void;
    negotiationHandler?(): NonNullable<Api2PolicyRegistrations["negotiateStore"]> | null;
    registerDiscountRoll(handler: DiscountRollHandler): void;
    discountRollHandler?(): DiscountRollHandler | null;
  } | null;
  readonly tiles: { register(filler: (fill: Api2TileFill) => void): void; player?(provider: PlayerTileProvider): void } | null;
  readonly valueAdjust?: {
    handlerFor(tval: number): TvalValueAdjustHandler | null;
    set(tval: number, handler: TvalValueAdjustHandler): void;
  } | null;
}

export function api2PolicyModHooks(registrations: Api2PolicyRegistrations, active: () => boolean): ModHooks {
  const hooks: ModHooks = {};
  if (registrations.loadRehydration) hooks.loadRehydration = active;
  if (registrations.experienceUpdates) hooks.experienceUpdates = active;
  if (registrations.flagIntersectionResult) hooks.flagIntersectionResult = active;
  if (registrations.monsterOwnDropThefts) hooks.monsterOwnDropThefts = active;
  if (registrations.monsterLoreCompleteness) hooks.monsterLoreCompleteness = active;
  if (registrations.forgetUnlitImpassableTerrain) hooks.forgetUnlitImpassableTerrain = active;
  if (registrations.classicSearch) hooks.classicSearch = active;
  if (registrations.statusTerrainFromMemory) hooks.statusTerrainFromMemory = active;
  if (registrations.missileCritFromState) hooks.missileCritFromState = active;
  if (registrations.forcedDescentStairs) hooks.forcedDescentStairs = active;
  if (registrations.forceFromBlastCenter) hooks.forceFromBlastCenter = active;
  if (registrations.monsterArcheryFrequency) hooks.monsterArcheryFrequency = (frequency) =>
    active() ? frequency > registrations.monsterArcheryFrequency!.greaterThan : null;
  if (registrations.walkBlockedByDiggable) hooks.walkBlockedByDiggable = (state, grid, deps) => {
      if (!active() || !movementTunnelTest(state, grid)) return null;
      tunnelAux(state, grid, deps as CaveCmdDeps);
      return state.z.moveEnergy;
    };
  if (registrations.startingOptions) hooks.newCharacter = (state) => {
    if (!active() || !state.options) return;
    applyStartingOptions(state.options, registrations.startingOptions!);
  };
  if (registrations.trapAllocation) hooks.trapAllocation = (allocation) => active() ? registrations.trapAllocation! : allocation;
  if (registrations.projectionRadiusClamp) hooks.projectionRadius = (rad, maxRange) => (active() && rad > maxRange ? maxRange : rad);
  if (registrations.levelRevisitTracking) hooks.levelRevisited = (chunk, frozenAt, now) => {
    if (!active()) return;
    /* Upstream's age_scent and forget_noise (5c45eb958): the scent grows by the
     * world ticks (one per ten game turns) that passed, a sum past the 16-bit
     * range fades the trail instead of wrapping it fresh, and the noise is
     * cleared in the interior only. */
    const increment = Math.trunc(now / 10) - Math.trunc(frozenAt / 10);
    for (let y = 1; y < chunk.height - 1; y += 1) {
      for (let x = 1; x < chunk.width - 1; x += 1) {
        const i = y * chunk.width + x;
        const scent = chunk.scent[i] ?? 0;
        if (scent > 0) chunk.scent[i] = increment <= 65535 && scent <= 65535 - increment ? scent + increment : 0;
        chunk.noise[i] = 0;
      }
    }
  };
  return hooks;
}

function applyStartingOptions(options: NonNullable<NonNullable<ModPluginContext["state"]>["options"]>, policy: Api2StartingOptionsPolicy): void {
  for (const [name, value] of Object.entries(policy.values)) {
    if (!options.isBirth(name)) options.set(name, value);
  }
  if (policy.hitpointWarn !== undefined) options.hitpointWarn = policy.hitpointWarn;
  if (policy.delayFactor !== undefined) options.delayFactor = policy.delayFactor;
  if (policy.lazymoveDelay !== undefined) options.lazymoveDelay = policy.lazymoveDelay;
}

const randartSizeContributions = new Map<string, { readonly multiplier: number; readonly active: () => boolean }>();

export function removeApi2RandartSetSize(id: string): void {
  randartSizeContributions.delete(id);
}

export function contributeApi2RandartSetSize(id: string, registrations: Api2PolicyRegistrations, active: () => boolean = () => true): () => void {
  const policy = registrations.randartSetSize;
  if (!policy) return () => undefined;
  const contribution = { multiplier: policy.multiplier, active };
  randartSizeContributions.set(id, contribution);
  return () => {
    if (randartSizeContributions.get(id) === contribution) randartSizeContributions.delete(id);
  };
}

export function api2RandartSetSize(): { readonly multiplier: number; readonly modId: string } | undefined {
  let result: { readonly multiplier: number; readonly modId: string } | undefined;
  const ids = [...randartSizeContributions.keys()];
  ids.sort((a, b) => {
    const left = policyLoadOrder.indexOf(a);
    const right = policyLoadOrder.indexOf(b);
    return (left < 0 ? policyLoadOrder.length : left) - (right < 0 ? policyLoadOrder.length : right);
  });
  for (const id of ids) {
    const contribution = randartSizeContributions.get(id)!;
    if (contribution.active()) result = { multiplier: contribution.multiplier, modId: id };
  }
  return result;
}

const prefContributions = new Map<string, PrefErrorPolicy>();
let policyLoadOrder: readonly string[] = [];
let priorPrefPolicy: PrefErrorPolicy | null = null;

function applyPrefContributions(): void {
  const ids = [...prefContributions.keys()];
  ids.sort((a, b) => {
    const left = policyLoadOrder.indexOf(a);
    const right = policyLoadOrder.indexOf(b);
    return (left < 0 ? policyLoadOrder.length : left) - (right < 0 ? policyLoadOrder.length : right);
  });
  const last = ids.at(-1);
  setPrefErrorPolicy(last === undefined ? priorPrefPolicy : prefContributions.get(last)!);
  if (last === undefined) priorPrefPolicy = null;
}

export function setApi2PolicyLoadOrder(ids: readonly string[]): void {
  policyLoadOrder = [...ids];
  if (prefContributions.size > 0) applyPrefContributions();
}

export function removeApi2PrefErrors(id: string): void {
  if (prefContributions.delete(id)) applyPrefContributions();
}

export function contributeApi2PrefErrors(id: string, registrations: Api2PolicyRegistrations): () => void {
  const declaration = registrations.prefErrors;
  if (!declaration) return () => undefined;
  if (prefContributions.size === 0) priorPrefPolicy = prefErrorPolicy();
  const policy = { continueAfterError: declaration.continueAfterError, reportLimit: declaration.reportLimit };
  prefContributions.set(id, policy);
  applyPrefContributions();
  return () => {
    if (prefContributions.get(id) !== policy) return;
    removeApi2PrefErrors(id);
  };
}

function valueFloor(ctx: TvalValueAdjustContext): number {
  const { reg, obj, qty, baseValue, totalAc } = ctx;
  if (obj.ego == null && obj.toA <= 0) return baseValue;
  let cheapest: number | null = null;
  for (const kind of reg.kinds) {
    if (kind.tval !== obj.tval || kind.ac <= totalAc) continue;
    const flags = obj.flags.clone();
    flags.wipe();
    const plain: GameObject = {
      ...obj,
      kind,
      tval: kind.tval,
      sval: kind.sval,
      ac: kind.ac,
      toA: 0,
      toH: kind.toH.base,
      toD: kind.toD.base,
      weight: kind.weight,
      dd: kind.dd,
      ds: kind.ds,
      pval: 0,
      ego: null,
      artifact: null,
      brands: null,
      slays: null,
      curses: null,
      activation: null,
      modifiers: obj.modifiers.map(() => 0),
      flags,
      elInfo: obj.elInfo.map(() => ({ resLevel: 0, flags: 0 })),
    };
    // Plain comparisons skip this policy when pricing calls it again.
    const price = objectValueReal(reg, plain, qty);
    if (cheapest === null || price < cheapest) cheapest = price;
  }
  return cheapest === null ? baseValue : Math.max(baseValue, cheapest);
}

/**
 * A first-party mod's own hook members, checked: each name is one of the game's
 * hooks, each value is a function, and none repeats a hook the mod already
 * gives through its API 2 hooks or tables.
 */
function nativeHooks(declared: unknown, taken: ModHooks): ModHooks {
  if (declared === undefined || declared === null) return {};
  if (typeof declared !== "object") throw new Error("its engineHooks is not an object");
  const out: Record<string, unknown> = {};
  for (const [name, fn] of Object.entries(declared)) {
    if (!(name in MOD_HOOK_FOLDS)) throw new Error(`its engineHooks names "${name}", which is not a game hook`);
    if (typeof fn !== "function") throw new Error(`its engineHooks "${name}" is not a function`);
    if (name in taken) throw new Error(`its engineHooks names "${name}", which it already declares through API 2`);
    out[name] = (fn as (...args: unknown[]) => unknown).bind(declared);
  }
  return out as ModHooks;
}

/**
 * A first-party mod's own tile seams, checked: an object whose `filler` and
 * `player` are functions when present, and no second filler beside a `tileMap`
 * table's, because the host keeps one filler per mod.
 */
function nativeTiles(declared: unknown, taken: Api2PolicyRegistrations): Pick<Api2PolicyRegistrations, "tileFiller" | "playerTile"> {
  if (declared === undefined || declared === null) return {};
  if (typeof declared !== "object") throw new Error("its engineTiles is not an object");
  const { filler, player } = declared as { filler?: unknown; player?: unknown };
  if (filler !== undefined && typeof filler !== "function") throw new Error("its engineTiles filler is not a function");
  if (player !== undefined && typeof player !== "function") throw new Error("its engineTiles player is not a function");
  if (filler !== undefined && taken.tileFiller) throw new Error("its engineTiles filler repeats the one its tileMap table installs");
  return {
    ...(filler ? { tileFiller: (filler as Api2TileFiller).bind(declared) } : {}),
    ...(player ? { playerTile: (player as Api2PlayerTileProvider).bind(declared) } : {}),
  };
}

/** Preceding registrations remain available when a contributing mod stops. */
export function installApi2PolicyRegistrations(
  registrations: Api2PolicyRegistrations,
  targets: Api2PolicyTargets,
  active: () => boolean,
): void {
  const displayOptions = registrations.displayOptions;
  if (displayOptions && targets.id) displayOptionContributions.set(targets.id, { value: displayOptions, active });
  const purgeInput = registrations.purgeInput;
  if (purgeInput && targets.id && targets.purgeInput) installPurgeInputPolicy(targets.id, purgeInput, targets.purgeInput, active);
  const ignoreRules = registrations.ignore;
  const state = targets.state;
  if (ignoreRules && state) {
    const prior = state.isIgnored;
    state.isIgnored = (object: GameObject) => active() && shouldIgnoreByPolicy(ignoreRules, object) ? true : prior?.(object) ?? false;
  }
  const roll = registrations.discountRoll;
  const excluded = registrations.storeAllocationExclude;
  if (excluded && targets.stores?.registerAllocationFilter) {
    const keys = new Set(excluded.map((selector) => selector.key));
    const prior = targets.stores.allocationFilterHandler?.();
    targets.stores.registerAllocationFilter((kind) => {
      if (prior?.(kind) === false) return false;
      return !active() || !keys.has(recordKey("object", { type: tvalFindName(kind.tval), name: kind.name }) ?? "");
    });
  }
  if (roll && targets.stores) {
    const prior = targets.stores.discountRollHandler?.();
    targets.stores.registerDiscountRoll((ctx) => (active() ? roll({ cost: ctx.cost, oneIn: (n) => ctx.rng.oneIn(n) }) : prior?.(ctx) ?? 0));
  }
  const negotiate = registrations.negotiateStore;
  if (negotiate && targets.stores?.registerNegotiation) {
    const prior = targets.stores.negotiationHandler?.();
    targets.stores.registerNegotiation(() => (active() ? negotiate() : null) ?? prior?.() ?? null);
  }
  if (registrations.valueFloor && targets.valueAdjust) {
    for (const tval of registrations.valueFloor.tvals) {
      const prior = targets.valueAdjust.handlerFor(tval);
      targets.valueAdjust.set(tval, (ctx) => active() ? valueFloor(ctx) : prior?.(ctx) ?? ctx.baseValue);
    }
  }
  const filler = registrations.tileFiller;
  if (filler && targets.tiles) {
    targets.tiles.register((fill) => {
      if (active()) filler(fill);
    });
  }
  const playerTile = registrations.playerTile;
  if (playerTile && targets.tiles?.player) {
    targets.tiles.player((view) => (active() ? (playerTile(view) as ReturnType<PlayerTileProvider>) : null));
  }
}

const displayOptionContributions = new Map<string, { readonly value: Api2DisplayOptionsPolicy; readonly active: () => boolean }>();

export function api2DisplayOption(field: keyof Omit<Api2DisplayOptionsPolicy, "kind">, fallback: boolean): boolean {
  let value = fallback;
  for (const contribution of displayOptionContributions.values()) if (contribution.active()) value = contribution.value[field];
  return value;
}

export function removeApi2PolicyRegistrations(id: string): void {
  displayOptionContributions.delete(id);
  purgeInputContributions.delete(id);
  if (purgeInputContributions.size === 0) {
    purgeInputOff?.();
    purgeInputOff = null;
  }
}

const purgeInputContributions = new Map<string, { readonly value: Api2PurgeInputPolicy; readonly target: NonNullable<Api2PolicyTargets["purgeInput"]>; readonly active: () => boolean }>();
let purgeInputOff: (() => void) | null = null;

function installPurgeInputPolicy(
  id: string,
  value: Api2PurgeInputPolicy,
  target: NonNullable<Api2PolicyTargets["purgeInput"]>,
  active: () => boolean,
): void {
  if (!purgeInputOff) {
    if (!target.isBindableTriggerKey(value.trigger)) return;
    purgeInputOff = target.display.onKey((event) => {
      if (event.key !== value.trigger || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
      const current = [...purgeInputContributions.values()].filter((item) => item.active() && item.value.trigger === event.key).at(-1);
      if (!current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!current.target.keyRepeat()?.isRepeat) current.target.cancelInput(current.value.escapeCount);
    });
  }
  purgeInputContributions.set(id, { value, target, active });
}

function shouldIgnoreByPolicy(rules: readonly Api2IgnorePolicyEntry[], object: GameObject): boolean {
  if (object.artifact || object.note?.includes("!k") || object.note?.includes("!*")) return false;
  return rules.some((rule) => object.tval === TV[rule.tval.toUpperCase() as keyof typeof TV] && object.kind.name.includes(rule.kindNameContains));
}

const pluginPolicies = new WeakMap<ModPlugin, { id: string; flags: Readonly<Record<string, boolean>>; registrations: Api2PolicyRegistrations }>();

/** A factory fault must not run again outside guarded hook composition, so registration reads only its cached results. */
export function api2PluginRegistrations(
  plugin: ModPlugin,
  id: string,
  flags: Readonly<Record<string, boolean>>,
): Api2PolicyRegistrations | undefined {
  const cached = pluginPolicies.get(plugin);
  if (!cached || cached.id !== id || Object.keys(cached.flags).length !== Object.keys(flags).length ||
    Object.entries(cached.flags).some(([name, value]) => flags[name] !== value)) return undefined;
  const { registrations } = cached;
  return Object.keys(registrations).length > 0 ? registrations : undefined;
}

/** The hooks a definition declares, by name, for `hooks.active`. */
function declaredHooks(hooks: Api2Hooks | undefined): Api2HookName[] {
  if (!hooks) return [];
  return (Object.keys(hooks) as Api2HookName[]).filter((name) => typeof hooks[name] === "function");
}

/** What the loader tells the shim about one mod; the same facts the host takes, less what the definition supplies. */
export type Api2PluginOptions = Omit<Api2HostOptions, "activeHooks" | "prefs">;

/**
 * The shim reads `options` at hook composition and registration so both use the loader's settled grants.
 *
 * - `hooks(ctx)` asks the definition for its hooks with the mod's id and flags
 *   and converts them to core hooks.
 * - `register(host, ctx)` builds the API 2 domains over `ctx` and calls
 *   `start`. A rejected `start` is logged through `ctx.log`, as a throw from an
 *   API 1 `register` is reported by the loader.
 * - `migrateBag` and `uninstall` pass through to `migrateBag` and `stop`.
 */
export function api2Plugin(definition: Api2ModDefinition, options: () => Api2PluginOptions): ModPlugin {
  let active: Api2HookName[] = [];
  const hosts = new Set<ReturnType<typeof createApi2Host>>();
  let stopped = false;
  let negotiationMod: ModApi2 | null = null;
  let releasePrefErrors: () => void = () => undefined;
  let releaseRandartSize: () => void = () => undefined;
  let generation = 0;
  const build = (ctx: ModPluginContext, extra: Partial<Api2HostOptions> = {}) => {
    const mod = createApi2Host(ctx, { ...options(), activeHooks: active,
      ...(definition.prefs ? { prefs: definition.prefs } : {}),
      ...(definition.install ? { install: definition.install } : {}), ...extra });
    hosts.add(mod);
    return mod;
  };
  const plugin: { -readonly [K in keyof ModPlugin]: ModPlugin[K] } = { api: SHIM_PLUGIN_API };
  const hostFor = (ctx: ModPluginContext): import("@rpgm-tools/neo-angband-mod-sdk").ModApi2 => {
    const mod = createApi2Host(ctx, options());
    hosts.add(mod);
    return mod;
  };
  for (const member of ["menu", "screen", "hud", "frontend"] as const) {
    const presenter = definition.presentation?.[member];
    if (!presenter) continue;
    Object.defineProperty(plugin, member, {
      enumerable: true,
      get: () => options().tier === "first-party" && options().firstParty?.presentation
        ? (ctx: ModPluginContext) => definition.presentation![member]!(hostFor(ctx))
        : undefined,
    });
  }
  const birth = definition.birth ?? definition.presentation?.birth;
  if (birth) Object.defineProperty(plugin, "birth", {
    enumerable: true,
    get: () => options().tier === "first-party" && options().firstParty?.presentation
      ? (ctx: ModPluginContext) => birth.call(definition.birth ? definition : definition.presentation, hostFor(ctx))
      : undefined,
  });
  if (definition.hooks || definition.policies || definition.engineHooks || definition.engineTiles || definition.storeNegotiation) {
    const hooksOf = definition.hooks?.bind(definition);
    const policiesOf = definition.policies?.bind(definition);
    const engineHooksOf = definition.engineHooks?.bind(definition);
    const engineTilesOf = definition.engineTiles?.bind(definition);
    plugin.hooks = (ctx: ModPluginContext): ModHooks | undefined => {
      stopped = false;
      const installedGeneration = generation;
      releasePrefErrors();
      releaseRandartSize();
      pluginPolicies.delete(plugin as ModPlugin);
      const engine = api2Engine(ctx, options());
      const context = { id: ctx.id, flags: plain({ ...ctx.flags }), settings: plain({ ...resolvedModSettings(ctx.id) }), ...(engine ? { engine } : {}) };
      const declared = hooksOf?.(context);
      const policies = policiesOf?.(context);
      let fromTables: Api2Hooks | undefined;
      if (policies !== undefined && policies !== null) {
        const problem = checkApi2Policies(policies);
        if (problem) throw new Error(`its policies are not valid: ${problem}`);
        const grants = options().grants;
        const effects = api2PolicyEffects(policies, (capability) => grants.has(capability));
        fromTables = effects.hooks;
        pluginPolicies.set(plugin as ModPlugin, { ...context, registrations: effects.registrations });
        releasePrefErrors = contributeApi2PrefErrors(ctx.id, effects.registrations);
      }
      const nativeTileSeams = engine && engineTilesOf ? nativeTiles(engineTilesOf({ ...context, engine }), pluginPolicies.get(plugin as ModPlugin)?.registrations ?? {}) : {};
      if (Object.keys(nativeTileSeams).length > 0) {
        const cached = pluginPolicies.get(plugin as ModPlugin);
        pluginPolicies.set(plugin as ModPlugin, { ...context, registrations: { ...(cached?.registrations ?? {}), ...nativeTileSeams } });
      }
      if (definition.storeNegotiation && options().grants.has("registry:store")) {
        const policy = definition.storeNegotiation(context);
        if (policy) {
          if (typeof policy.quote !== "function" || (policy.settled !== undefined && typeof policy.settled !== "function")) {
            throw new Error("its store negotiation policy must provide a quote function and an optional settled function");
          }
          const handler: Api2StoreNegotiationHandler = {
            quote: (quote) => negotiationMod ? policy.quote(negotiationMod, quote) : { kind: "cancel" },
            settled: (result) => negotiationMod ? policy.settled?.(negotiationMod, result) : undefined,
          };
          const cached = pluginPolicies.get(plugin);
          pluginPolicies.set(plugin, { ...context, registrations: {
            ...cached?.registrations,
            negotiateStore: () => negotiationMod && !stopped && generation === installedGeneration &&
              options().grants.has("registry:store") ? handler : null,
          } });
        }
      }
      const merged = fromTables === undefined ? declared : { ...fromTables };
      if (fromTables && merged) {
        for (const [name, fn] of Object.entries(declared ?? {})) {
          if (typeof fn === "function") (merged as Record<string, unknown>)[name] = (fn as (...args: unknown[]) => unknown).bind(declared);
        }
      }
      active = declaredHooks(merged);
      const fromApi2: ModHooks = merged ? {
        ...api2ToModHooks(merged, (capability) => options().grants.has(capability)),
        ...api2PolicyModHooks(pluginPolicies.get(plugin)?.registrations ?? {}, () => !stopped && generation === installedGeneration),
      } : {};
      const native = engine && engineHooksOf ? nativeHooks(engineHooksOf({ ...context, engine }), fromApi2) : {};
      releaseRandartSize = contributeApi2RandartSetSize(ctx.id, pluginPolicies.get(plugin)?.registrations ?? {}, () => !stopped && generation === installedGeneration && options().grants.has("registry:randart-size"));
      const all = { ...native, ...fromApi2 };
      return Object.keys(all).length > 0 || merged ? all : undefined;
    };
  }
  if (definition.start || definition.actions?.length || definition.titleActions?.length || definition.storeNegotiation) {
    const start = definition.start?.bind(definition);
    plugin.register = (host, ctx) => {
      stopped = false;
      const mod = build(ctx, { registry: host });
      if (definition.storeNegotiation) negotiationMod = mod;

      for (const row of definition.titleActions ?? []) {
        if (!mod.ui.title || (options().tier === "first-party" && (!mod.meta.granted("profiles:manage") || !mod.meta.granted("saves:manage")))) {
          ctx.log(`title action "${row.id}" needs title, profile and save grants`);
          continue;
        }
        void mod.ui.title.registerRow(row).then((result) => {
          if (!result.ok) ctx.log(`title action "${row.id}" was refused`);
        });
      }
      for (const action of definition.actions ?? []) {
        void mod.ui.gameMenu.register(action.action, action.label, () => action.run(mod)).then((result) => {
          if (!result.ok) ctx.log(`menu action "${action.action}" was refused`);
        });
      }
      const started = start?.(mod);
      if (started && typeof (started as Promise<void>).then === "function") {
        (started as Promise<void>).catch((e: unknown) => {
          ctx.log(`start failed: ${e instanceof Error ? e.message : String(e)}`);
        });
      }
    };
  }
  if (definition.controller) {
    const decide = definition.controller.bind(definition);
    plugin.controller = (ctx) => {
      const opts = options();
      if (!ctx.state) return undefined;
      if (opts.tier !== "first-party" && (!opts.grants.has("input:controller") || !opts.grants.has("input:intent") ||
        !(opts.grants.has("state:interaction.read") || opts.grants.has("state:*.read")) ||
        (opts.execution !== "worker" && !opts.developerInProcess))) return undefined;
      const engine = api2Engine(ctx, opts);
      if (definition.armed && !definition.armed({ id: ctx.id, flags: plain({ ...ctx.flags }), settings: plain({ ...resolvedModSettings(ctx.id) }), armed: ctx.controllerArmed === true, ...(engine ? { engine } : {}) })) return undefined;
      const lacking = [
        ...(opts.grants.has("state:interaction.read") || opts.grants.has("state:*.read") ? [] : ["state:interaction.read"]),
        ...(opts.grants.has("input:intent") ? [] : ["input:intent"]),
        ...(opts.grants.has("input:prompt.reply") ? [] : ["input:prompt.reply"]),
      ];
      if (lacking.length > 0) ctx.log(`controller cannot drive the game without ${lacking.join(", ")}; add ${lacking.length === 1 ? "it" : "them"} to the manifest's capabilities`);
      stopped = false;
      const state = ctx.state;
      const installedGeneration = generation;
      let pending = false;
      let deciding = false;
      let queued: { command: PlayerCommand; token: ReturnType<typeof inputToken> } | undefined;
      const takeAnswer = (): PlayerCommand | null => {
        const answer = queued;
        queued = undefined;
        return answer && tokenIsCurrent(state, answer.token) ? answer.command : null;
      };
      const gate = createIntentGate({ state,
        registry: {
          has: (code) => ctx.intent?.catalogue?.().commands.some((command) => command.code === code) ?? true,
          codes: () => ctx.intent?.catalogue?.().commands.map((command) => command.code) ?? [],
        },
        snapshotSource: { phase: () => ctx.snapshot?.()?.phase ?? "play", prompt: () => ctx.snapshot?.()?.prompt ?? null },
        push: (command) => { queued = { command, token: inputToken(state) }; },
        storeCommand: (command) => { queued = { command, token: inputToken(state) }; return true; },
        advance: () => undefined,
      });
      const mod = build(ctx, { intent: { submit: (token, intent) => {
        if (stopped || installedGeneration !== generation || !deciding || queued) return { accepted: false, reason: "this controller decision has ended" };
        const driver = ctx.driver?.();
        if (driver && (driver.kind !== "controller" || driver.owner !== ctx.id)) return { accepted: false, code: "controller-owned", reason: "this mod does not hold the keyboard" };
        return opts.tier === "first-party" ? gate.submit(token, intent) : gameplayIntents(gate).submit(token, intent);
      } } });
      const drive = (): PlayerCommand | null => {
        if (stopped || installedGeneration !== generation) return null;
        if (queued) {
          return takeAnswer();
        }
        if (pending) return null;
        const snap = ctx.snapshot?.();
        if (!opts.grants.has("state:interaction.read") && !opts.grants.has("state:*.read")) return null;
        const input = plain({ token: inputToken(state), driver: snap?.driver ?? { kind: "controller" as const, owner: ctx.id },
          phase: snap?.phase === "pregame" ? bootPhase() : snap?.phase ?? "play" as const, messagePending: snap?.messagePending ?? false, prompt: snap?.prompt ?? null,
          resting: snap?.resting ?? null,
          running: (ctx.state?.run?.running ?? 0) > 0,
          repeating: (ctx.state?.cmdQueue?.[0]?.repeatRemaining ?? 0) > 0,
          repeatsLeft: ctx.state?.cmdQueue?.[0]?.repeatRemaining ?? 0,
          unignoring: (ctx.state?.unignoring ?? 0) > 0,
          messages: opts.grants.has("state:messages.read") || opts.grants.has("state:*.read") ? snap?.messages?.log.slice(-100) ?? null : null,
          storeStatus: (opts.grants.has("state:stores.read") && opts.grants.has("state:inventory.read")) || opts.grants.has("state:*.read") ? snap?.storeStatus ?? null : null,
          activeBlast: opts.grants.has("state:map.read") || opts.grants.has("state:*.read") ? snap?.activeBlast ?? null : null });
        deciding = true;
        try {
          const result = decide(mod, input);
          if (result && typeof result.then === "function") {
            pending = true;
            result.catch((error: unknown) => ctx.log(`controller failed: ${error instanceof Error ? error.message : String(error)}`))
              .finally(() => { pending = false; deciding = false; });
          } else deciding = false;
        } catch (error) {
          deciding = false;
          throw error;
        }
        return takeAnswer();
      };
      const onKey = opts.tier === "first-party" || opts.grants.has("input:observe") ? definition.onKey?.bind(definition) : undefined;
      const onDeath = definition.onDeath;
      if (onKey === undefined && onDeath === undefined) return drive;
      return {
        controller: drive,
        ...(onKey ? { onKey: (press: ControllerKeyPress) => onKey(plain(press)) } : {}),
        ...(onDeath ? { onDeath } : {}),
      };
    };
  }
  if (definition.migrateBag) {
    const migrate = definition.migrateBag.bind(definition);
    plugin.migrateBag = (data, fromSchema) => migrate(structuredClone(data) as JsonValue, fromSchema);
  }
  plugin.uninstall = () => {
    stopped = true;
    generation += 1;
    pluginPolicies.delete(plugin as ModPlugin);
    releasePrefErrors();
    releaseRandartSize();
    const cached = pluginPolicies.get(plugin as ModPlugin);
    if (cached) removeApi2PolicyRegistrations(cached.id);
    try { definition.stop?.(); } finally {
      for (const mod of hosts) disposeApi2Host(mod);
      hosts.clear();
    }
  };
  return plugin;
}

/**
 * Where each member of the API 1 context lives in API 2. "retired" members
 * have no API 2 form: they hand out live engine objects, mutable registries or
 * call-by-name access, and each names what replaces it.
 */
export const API1_CONTEXT_MAP: Readonly<Record<keyof ModPluginContext, string>> = Object.freeze({
  id: "meta.id",
  api: "meta.api (a semver string, not an integer)",
  engine: "meta.engine",
  flags: "meta.flags",
  settings: "meta.settings, meta.setSetting",
  core: "engine.core (in-process only, with engine:access)",
  authoring: "manage.authoring (first-party only, with mod:authoring)",
  state: "engine.state (in-process only, with engine:access)",
  assetUrl: "content.asset",
  data: "content.own",
  prefs: "store.prefs (with an explicit prefs migration)",
  display: "presentation.display (first-party only)",
  subwindows: "presentation.subwindows (first-party only)",
  snapshot: "view.input",
  driver: "view.input().driver",
  controller: "act.controller",
  mods: "meta.mods",
  events: "events.on, events.off (known-data payloads)",
  knownLevel: "view.level",
  inspect: "view.inspect (inspectItem is item; spellInfo is spell)",
  intent: "act.submit, view.catalogue",
  prompt: "act.answer",
  tiles: "presentation.tiles (first-party only)",
  keyRepeat: "presentation.keyRepeat (first-party only)",
  options: "view.options, manage.options (first-party editor)",
  keybindings: "manage.keys (first-party editor)",
  look: "manage.look (first-party manager)",
  knowledge: "view.knowledge (category and id select a recall page)",
  saves: "manage.saves (first-party only)",
  session: "manage.session (first-party only)",
  shared: "not yet in API 2: values shared between mods",
  title: "ui.title; presentation.title (first-party only)",
  profiles: "manage.profiles (first-party only)",
  controllerArmed: "meta.controllerArmed",
  character: "view.character, view.player().key, events.on(\"run-end\")",
  keymaps: "ui.keys",
  characterStore: "store.character",
  newCharacter: "meta.newCharacter",
  log: "meta.log",
  net: "net.request, net.credentials (credentials by opaque reference)",
  backupFolder: "backupFolder (under backup:folder)",
  ui: "ui.mount, ui.patch; presentation.panels (first-party DOM panels)",
  installMod: "manage.mods.planInstall, manage.mods.applyPlan (repository installs, first-party only)",
  reloadGame: "manage.reloadGame (first-party only)",
  loadModForSession: "manage.loadForSession (first-party only)",
  readMod: "manage.mods.discover (first-party only)",
  debug: "retired from public mods: debug tooling is first-party",
  wizard: "manage.wizard (first-party only, with debug:wizard)",
  registries: "engine.registries (in-process only, with engine:access)",
  composedRecords: "content.records, content.lookup",
});
