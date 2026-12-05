/**
 * The capability vocabulary: every capability a mod can declare, for every
 * runtime tier, in one list.
 *
 * Each entry gives the string an author writes, the schema of its argument when
 * it has one, the consent sentence a player reads, what stops working when the
 * player refuses it, whether the mod can still load without it, whether it is
 * one of the powerful grants the consent screen highlights, and which tiers may
 * hold it. `parseCapability` (capabilities.ts) reads this list, and so does the
 * web host's consent text (capability-describe.ts), so a capability added here
 * is parsed, described and listed in one change.
 *
 * Plain data and types, with no dependency on host code, so both the in-process
 * host and the Worker broker can import it.
 *
 * Namespaces:
 *  - `public`: any tier listed in `tiers` may declare it.
 *  - `manage`: mod management (installing mods, profiles, the session, the
 *    management screens). Not part of the public vocabulary: only first-party
 *    mods hold these, through the `manage` API namespace.
 *  - `truth`: information the character does not have, such as the real map
 *    under the player's memory. First-party only, and never covered by any
 *    wildcard grant: a mod gets it only by naming it.
 *
 * A capability a manifest does not list is not granted.
 */

import { MOD_PERMISSION_TEXT } from "./mod-permission-text.js";
import { API2_POLICY_KINDS } from "./api2/policies.js";

/** A capability string parsed into its structured form. */
export type ParsedCapability =
  | { kind: "engine"; action: "access" }
  | { kind: "command"; action: "add" | "submit" }
  | { kind: "input"; action: "intent" | "controller" | "observe" }
  | { kind: "input-prompt"; action: "reply" }
  | { kind: "event"; name: string }
  | { kind: "state"; domain: string; access: "read" }
  | { kind: "network"; host: string }
  | { kind: "registry"; domain: string }
  | { kind: "display"; action: "replace" | "filter" }
  | { kind: "ui"; region: string; action: "replace" | "create" | "mount" }
  | { kind: "backup"; action: "folder" }
  | { kind: "mod"; action: "install" | "session" | "authoring" }
  | { kind: "store"; action: "kv" | "session" }
  | { kind: "mod-read"; action: "read" }
  | { kind: "debug"; action: "spawn" | "wizard" }
  | { kind: "keymap"; action: "write" | "edit" }
  | { kind: "options"; action: "write" | "manage" }
  | { kind: "query"; action: "snapshot" }
  | { kind: "policy"; action: "install" }
  | { kind: "hook"; action: "respond" }
  | { kind: "registry-declaration"; action: "declare" }
  | { kind: "ui-region"; action: "write" }
  | { kind: "ui-panel"; action: "write" }
  | { kind: "prefs"; action: "read" | "write" }
  | { kind: "asset"; action: "read" }
  | { kind: "saves"; action: "manage" }
  | { kind: "title"; action: "add" }
  | { kind: "menu-row"; action: "add" }
  | { kind: "profiles"; action: "manage" }
  | { kind: "session"; action: "control" }
  | { kind: "screens"; action: "manage" }
  | { kind: "shared"; action: "read" | "publish" };

/**
 * The runtime tiers that can hold capabilities. The data tier runs no code and
 * holds none.
 *
 *  - `first-party`: the first-party mods, in process.
 *  - `reviewed`: a community mod reviewed for in-process use.
 *  - `sideloaded`: a mod installed from outside the registry.
 *  - `worker`: a community mod in an isolated Worker behind the host broker.
 */
export type CapabilityTier = "first-party" | "reviewed" | "sideloaded" | "worker";

/** Every tier, for iterating. */
export const CAPABILITY_TIERS: readonly CapabilityTier[] = ["first-party", "reviewed", "sideloaded", "worker"];

/** See the module header. */
export type CapabilityNamespace = "public" | "manage" | "truth";

/** The argument of a capability that takes one, such as the event name in `event:<name>`. */
export interface CapabilityArgument {
  /** The placeholder in `capability` and in the consent text: `name` for `event:<name>`. */
  readonly name: string;
  /** The values it accepts, as a regular expression source matched against the whole argument. */
  readonly pattern: string;
  /** What the argument names, for authors. */
  readonly description: string;
}

/** One capability in the vocabulary. */
export interface CapabilityEntry {
  /** As written in a manifest. `<name>` marks the argument, when there is one. */
  readonly capability: string;
  /** The argument schema. Empty for a capability with a fixed spelling. */
  readonly args: readonly CapabilityArgument[];
  /** The consent sentence. `{name}` is replaced with the argument's value. */
  readonly consent: string;
  /** What stops working when the player refuses it. */
  readonly withoutIt: string;
  /**
   * True when the mod still loads with this refused and only the functions that
   * need it stop. False when the grant is set up as the mod loads, so a refusal
   * leaves the mod unable to start.
   */
  readonly canRunWithout: boolean;
  /** One of the grants the consent screen highlights. */
  readonly powerful: boolean;
  readonly namespace: CapabilityNamespace;
  /** The tiers that may hold it. */
  readonly tiers: readonly CapabilityTier[];
  /** True for a wildcard grant (`state:*.read`, `registry:*`, `network:*`, `ui:*.replace`). */
  readonly wildcard?: true;
}

const IN_PROCESS: readonly CapabilityTier[] = ["first-party", "reviewed", "sideloaded"];
const ALL_TIERS: readonly CapabilityTier[] = CAPABILITY_TIERS;
const FIRST_PARTY: readonly CapabilityTier[] = ["first-party"];
const POLICY_CAPABILITIES = new Set(API2_POLICY_KINDS.map((kind) => kind.capability));

/** A fixed-spelling entry plus the structured form it parses to. */
interface FixedEntry extends CapabilityEntry {
  readonly parsed: ParsedCapability;
}

/** An entry with one argument, plus how it is recognised and built. */
interface TemplateEntry extends CapabilityEntry {
  readonly prefix: string;
  readonly suffix: string;
  readonly build: (value: string) => ParsedCapability;
}

function fixed(
  capability: string,
  parsed: ParsedCapability,
  consent: string,
  withoutIt: string,
  options: {
    powerful: boolean;
    tiers?: readonly CapabilityTier[];
    namespace?: CapabilityNamespace;
    canRunWithout?: boolean;
    wildcard?: true;
  },
): FixedEntry {
  return {
    capability,
    parsed,
    args: [],
    consent,
    withoutIt,
    canRunWithout: options.canRunWithout ?? true,
    powerful: options.powerful,
    namespace: options.namespace ?? "public",
    tiers: options.tiers ?? IN_PROCESS,
    ...(options.wildcard ? { wildcard: true as const } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Registry overrides                                                  */
/* ------------------------------------------------------------------ */

/**
 * Policy tables share registry permissions with plugins so the player can consent to each change in either runtime. A refused grant leaves its policy tables uninstalled.
 *
 * A tile filler only writes where the tile pack leaves a tile empty, so it cannot replace an assigned tile.
 */
const REGISTRY_DOMAINS: readonly (readonly [string, string, boolean])[] = [
  ["effect", "Override effect, combat, and magic logic", true],
  ["room", "Override dungeon / level generation and prevent new up stairs under forced descent", true],
  ["profile", "Add new kinds of dungeon level, and change which kind you get at a depth", true],
  ["blow", "Change what monster attacks do to you, and add new kinds of attack", true],
  ["store", "Change what shops buy from you, what they keep in stock, and how you agree on a price", true],
  ["command", "Change what player commands do, add commands, tunnel when a walk meets diggable rock, purge input with F2, name the timed effects a complete rest waits out, and run host-owned classic searches or toggle continuous search mode", true],
  ["monster", "Override monster AI (take over monster turns), keep monster noise and scent in saves, and clear the noise and age the scent of a level you come back to", true],
  ["projection", "Change what spells, breaths and other elements do to the dungeon, to items on the floor, and to you, and stop a blast growing past the longest range a spell can reach", true],
  ["ui-entry", "Change how your resistances, abilities and stat modifiers are worked out and drawn on the character sheet and the equipment comparison, rewrite screen text and grouped help prose, add a line to end screens and dumps, add an acknowledged birth note, choose how preference errors are handled, set new-character options, ignore matching items, choose store and monster-list displays, and give a cursed or sticky light source no radius", true],
  ["glyph", "Change what the symbols in a room or vault layout mean when a level is drawn", true],
  ["effect-info", "Change what the game tells you about objects and effects, and use computed state inputs for missile criticals in item descriptions", true],
  ["randart-size", "Change how many random artifacts a new character can find.", true],
  ["randart", "Change how random artifacts are built - what powers they can get, and what each kind of item starts with", true],
  ["rune", "Teach the game about a new kind of RUNE - what it is called, what an item carries, and how the player learns it, including during a shapechange", true],
  ["tval", "Change how items are priced and how floor items are ordered, and teach the game about a new kind of item - whether it can be worn or wielded and whether it has an unidentified flavour", true],
  ["vocab", "Add new vocabulary - flags, stats, and other terms", false],
  ["menu", "Rewrite one named game menu's semantic rows and layout", true],
  ["message", "Change message text and character history, request pauses after messages, add message types, and choose which sounds play for them", false],
  ["tiles", "Supply tiles for creatures and items your tile set does not draw", false],
];

const WORKER_REGISTRY_CONSENT: Readonly<Record<string, string>> = {
  effect: "Install bounded heal, damage, and message effect programs. Any character they touch becomes permanently unscorable, and its run can no longer be reproduced from its seed.",
  room: "Select host room builders for named room types and set general trap counts and placement on classic levels, and prevent new up stairs under forced descent. Any character this touches becomes permanently unscorable, and its run can no longer be reproduced from its seed.",
  profile: "Add weighted dungeon profiles copied from existing profiles. Any character this touches becomes permanently unscorable, and its run can no longer be reproduced from its seed.",
  blow: "Set fixed damage and visibility for monster blow effects. Any character this touches becomes permanently unscorable, and its run can no longer be reproduced from its seed.",
  glyph: "Map room or vault symbols to existing symbol behavior. Any character this touches becomes permanently unscorable, and its run can no longer be reproduced from its seed.",
  randart: "Set bounded combat stats for random artifact abilities and item preparation. Any character this touches becomes permanently unscorable, and its run can no longer be reproduced from its seed.",
  vocab: "Declare vocabulary terms and labels that belong to the mod. Any character this touches becomes permanently unscorable, and its run can no longer be reproduced from its seed.",
  menu: "Rename or hide existing rows in supported gameplay menus. Permissions stay under host control, and any character this touches becomes permanently unscorable and its run can no longer be reproduced from its seed.",
};

/** What the player would call each HUD region or screen family `ui:<region>.replace` hands over. */
const UI_REGIONS: readonly (readonly [string, string, string])[] = [
  ["messages", "message line at the top of the screen", "The game draws its own message line."],
  ["sidebar", "vitals panel - your hit points, food, armour and depth", "The game draws its own vitals panel."],
  ["status", "status line along the bottom of the screen", "The game draws its own status line."],
  /* Not regions: every menu, every full screen and character creation, each
   * held by one presenter that declines what it has no better way to show.
   * One grant per family, because a grant per menu id would be a consent list
   * nobody could read. */
  ["menu", "menus and choices the game offers you", "The game shows its own menus."],
  ["screen", "full screens - your inventory, character sheet and the rest", "The game shows its own full screens."],
  ["birth", "character creation screens", "The game shows its own character creation screens."],
];

const WORKER_TEXT_CONSENT: Readonly<Record<string, string>> = {
  messages: "Replace game messages with its own text. The mod can use this to hide or change warnings.",
  sidebar: "Replace your vitals panel with its own text. The panel can then misstate your health, food, armor, or depth.",
  status: "Replace the status line with its own text. The status line can then hide harmful conditions.",
  menu: "Replace gameplay menus with host-drawn text and choices. The mod can mislabel choices and hide options, but the game keeps control of permission dialogs.",
  screen: "Replace gameplay screens with host-drawn text and local choices. The mod can misrepresent your inventory and character information, but game actions and permission dialogs stay with the game.",
  birth: "Replace character creation with host-drawn text and propose legal choices. Birth options stay locked, and the game shows you the actual character summary and asks before starting that character.",
};

const FIXED_ENTRIES: readonly FixedEntry[] = [
  fixed("input:controller", { kind: "input", action: "controller" }, MOD_PERMISSION_TEXT.controller,
    MOD_PERMISSION_TEXT.denied, { powerful: true, tiers: ALL_TIERS }),
  fixed("input:observe", { kind: "input", action: "observe" }, MOD_PERMISSION_TEXT.observe,
    MOD_PERMISSION_TEXT.denied, { powerful: true, tiers: ALL_TIERS }),
  fixed("engine:access", { kind: "engine", action: "access" }, MOD_PERMISSION_TEXT.inProcess,
    "The mod cannot use the live engine.", { powerful: true }),
  fixed("command:add", { kind: "command", action: "add" }, "Add new player commands",
    "The commands this mod adds are not available.", { powerful: false, tiers: ALL_TIERS }),
  fixed("command:submit", { kind: "command", action: "submit" }, "Ask the game to run commands by their names, the way your own keys do",
    "The mod cannot ask the game to run commands for you.", { powerful: true, tiers: ALL_TIERS }),
  fixed("input:intent", { kind: "input", action: "intent" }, "Act on your character's behalf with the same commands your own keys use",
    "The mod cannot move or act for your character.", { powerful: true, tiers: ALL_TIERS }),
  fixed("input:prompt.reply", { kind: "input-prompt", action: "reply" }, "Answer the game's current question through its input handler",
    "The mod cannot answer the game's questions for you, so you answer them yourself.", { powerful: true, tiers: ALL_TIERS }),
  fixed("saves:manage", { kind: "saves", action: "manage" }, "List, load, rename and delete your characters; deletion asks you first",
    "The mod's own character list does not appear; the game's list still works.", { powerful: true, tiers: ALL_TIERS }),
  fixed("ui:title", { kind: "title", action: "add" }, "Add title screen actions",
    "The mod's entries on the title screen do not appear.", { powerful: false, tiers: ALL_TIERS }),
  fixed("ui:menu.row", { kind: "menu-row", action: "add" }, "Add a row to the game menu",
    "The mod's row in the game menu does not appear.", { powerful: false, tiers: ALL_TIERS }),
  fixed("shared:read", { kind: "shared", action: "read" }, "Read JSON data that other mods explicitly publish. Private mod storage stays hidden from this mod.",
    "The mod cannot see what other mods share with it.", { powerful: false, tiers: ALL_TIERS }),
  fixed("shared:publish", { kind: "shared", action: "publish" }, "Share selected JSON data with every other mod that holds shared:read. Those mods can keep that data or send it elsewhere.",
    "Other mods cannot see what this mod shares.", { powerful: false, tiers: ALL_TIERS }),
  fixed("display:replace", { kind: "display", action: "replace" }, "Draw the dungeon with bounded grid glyphs and host color tokens. The mod can hide dangers or show a misleading map, but host dialogs stay protected.",
    "The game draws the map itself and this mod's view is not used.", { powerful: true, canRunWithout: false, tiers: ALL_TIERS }),
  fixed("display:filter", { kind: "display", action: "filter" }, "Change how the game looks. The mod can make details hard to see, but host permission dialogs keep their own appearance.",
    "The game's screen is shown without this mod's filter.", { powerful: false, tiers: ALL_TIERS }),
  fixed("ui:*.replace", { kind: "ui", region: "*", action: "replace" }, "Replace messages, vitals, status, gameplay menus, gameplay screens, and character creation with host-drawn text and choices. The mod can mislead you, but the game keeps control of permissions, birth options, and final character acceptance.",
    "The game draws its own interface around the map.", { powerful: true, wildcard: true, tiers: ALL_TIERS }),
  ...UI_REGIONS.map(([region, words, withoutIt]) =>
    fixed(`ui:${region}.replace`, { kind: "ui", region, action: "replace" }, WORKER_TEXT_CONSENT[region] ?? `Draw the ${words} instead of the game`,
      withoutIt, { powerful: true, ...(Object.hasOwn(WORKER_TEXT_CONSENT, region) ? { tiers: ALL_TIERS } : {}) })),
  /* `create` adds a rectangle of the game's own character grid; it hands over
   * nothing the game already draws, so it is its own action, and `ui:*.replace`
   * does not cover it (#261). */
  fixed("ui:region.create", { kind: "ui", region: "region", action: "create" }, "Add text panels over or beside the game. These panels can cover information and show misleading instructions, but host dialogs stay protected.",
    "The panels this mod draws on the game screen do not appear.", { powerful: true, tiers: ALL_TIERS }),
  /* `mount` puts real web content above the game. The consent text tells the
   * player the two facts they have no other way to learn: what they see may
   * not be the game, and what they type into it is the mod's to read. */
  fixed("ui:panel.mount", { kind: "ui", region: "panel", action: "mount" }, "Draw its own interface over the game with real web pages - it can look exactly like the game's own screens, cover them completely, and read whatever you type, paste or drop into it",
    "The mod's own windows over the game do not open.", { powerful: true, tiers: ALL_TIERS }),
  fixed("ui:region", { kind: "ui-region", action: "write" }, "Add and update a host-painted text region on the game screen",
    "The text area this mod fills on the game screen stays empty.", { powerful: true, tiers: ALL_TIERS }),
  fixed("ui:panel", { kind: "ui-panel", action: "write" }, "Show panels of buttons and text that the game draws for this mod",
    "The panels this mod asks the game to draw do not appear.", { powerful: false, tiers: ALL_TIERS }),
  fixed("backup:folder", { kind: "backup", action: "folder" }, "Receive character backup notices, list backup file names, and request bounded writes in a folder you pick. For Workers, the desktop asks before each write and keeps files in this installation's subfolder without revealing that path or your save contents.",
    "The mod cannot write backups to a folder you pick.", { powerful: false, tiers: ALL_TIERS }),
  fixed("mod:read", { kind: "mod-read", action: "read" }, "Ask the game to read public mod metadata and file names from a GitHub repository after you confirm. GitHub learns about the lookup. No file text comes back, and nothing is installed.",
    "The mod cannot look up other mods by their repository address.", { powerful: true, tiers: ALL_TIERS }),
  fixed("debug:spawn", { kind: "debug", action: "spawn" }, "Conjure items and creatures into your game, the way the debug commands do - it asks first, and the character it happens to is marked for good and can no longer be scored",
    "The mod cannot create items or creatures in your game.", { powerful: true, tiers: ALL_TIERS }),
  /* The wizard grant costs the session rather than the score: it refuses to run
   * until the session is cut loose from its save. */
  fixed("debug:wizard", { kind: "debug", action: "wizard" }, "Ask the game to use debug commands after you confirm, which marks this character unscorable and permanently stops this session from saving. Your character on disk keeps its last save, and any progress after that is lost on reload.",
    "The mod cannot use the game's debug commands.", { powerful: true, tiers: ALL_TIERS }),
  fixed("keymap:write", { kind: "keymap", action: "write" }, "Create new shortcut keymaps in your current keyset without replacing your existing shortcuts",
    "The shortcut keys this mod offers to add are not created.", { powerful: false, tiers: ALL_TIERS }),
  fixed("keymap:edit", { kind: "keymap", action: "edit" }, "Change or remove shortcuts in your current keyset and request one key for binding. Host recovery keys and input to permission dialogs stay with the game.",
    "The mod's keymap editor cannot change your keymaps.", { powerful: true, tiers: ALL_TIERS }),
  fixed("options:write", { kind: "options", action: "write" }, "Change your interface options and delays. This permission cannot change birth, cheat, or score options.",
    "The mod cannot change your options; the options menu still works.", { powerful: false, tiers: ALL_TIERS }),
  fixed("query:snapshot", { kind: "query", action: "snapshot" }, "Read the host's named, cloned engine and content snapshots",
    "The mod cannot read the game's snapshots.", { powerful: false, tiers: ALL_TIERS }),
  fixed("policy:install", { kind: "policy", action: "install" }, "Install declared host-side policies that the game evaluates synchronously",
    "The rules this mod declares for the game to apply are not installed.", { powerful: true, tiers: ALL_TIERS }),
  fixed("hook:respond", { kind: "hook", action: "respond" }, "Answer approved asynchronous game decisions with a safe timeout fallback",
    "The game makes those decisions without asking this mod.", { powerful: true, tiers: ALL_TIERS }),
  fixed("registry:declare", { kind: "registry-declaration", action: "declare" }, "Declare host-owned commands or content using approved data schemas",
    "The commands and content this mod declares are not added.", { powerful: true, tiers: ALL_TIERS }),
  fixed("prefs:read", { kind: "prefs", action: "read" }, "Read the settings this mod saved earlier",
    "The mod starts from its defaults each time.", { powerful: false, tiers: ALL_TIERS }),
  fixed("prefs:write", { kind: "prefs", action: "write" }, "Save its own settings between sessions",
    "Changes to the mod's settings are lost when you close the game.", { powerful: false, tiers: ALL_TIERS }),
  fixed("store:kv", { kind: "store", action: "kv" }, "The mod can keep its own records on this installation across profiles and characters",
    "The mod cannot keep records between sessions.", { powerful: false, tiers: ALL_TIERS }),
  fixed("store:session", { kind: "store", action: "session" }, "The mod can keep its own records until this tab closes",
    "The mod cannot keep records across a reload in this tab.", { powerful: false, tiers: ALL_TIERS }),
  fixed("asset:read", { kind: "asset", action: "read" }, "Read files that came with this mod",
    "The mod cannot open the images and data files it ships with.", { powerful: false, tiers: ALL_TIERS }),
  fixed("state:*.read", { kind: "state", domain: "*", access: "read" }, "Read ALL game state, except the parts of the map your character has not found",
    "The mod cannot read the game state it uses.", { powerful: true, tiers: ALL_TIERS, wildcard: true }),
  fixed("state:map-actual.read", { kind: "state", domain: "map-actual", access: "read" }, "See the true map, hidden terrain, traps, items, shop knowledge, every monster, and true race abilities. Any character this touches becomes permanently unscorable.",
    "The mod sees only what your character has found.", { powerful: true, tiers: [...FIRST_PARTY, "worker"], namespace: "truth" }),
  fixed("state:monsters-actual.read", { kind: "state", domain: "monsters-actual", access: "read" }, "See every creature's location and exact state, including creatures you have not seen, and true race abilities. Any character this touches becomes permanently unscorable.",
    "The mod sees only what your character has learned about creatures.", { powerful: true, tiers: [...FIRST_PARTY, "worker"], namespace: "truth" }),
  fixed("network:*", { kind: "network", host: "*" }, "Send network requests to ANY host (your data could leave this device)",
    "The mod cannot reach the internet.", { powerful: true, tiers: ALL_TIERS, wildcard: true }),
  fixed("network:local", { kind: "network", host: "local" }, "Send network requests to servers on this computer or your local network",
    "The mod cannot reach servers on this computer or your local network.", { powerful: true, tiers: ALL_TIERS }),
  fixed("registry:*", { kind: "registry", domain: "*" }, "Override ANY game system - effects, level and dungeon generation, monster attacks, shops, commands, monster AI, what spells and breaths do, what a vault symbol means, and vocabulary (full trusted, in-process access)",
    "None of the game systems this mod changes are changed, and the mod does not start.", { powerful: true, canRunWithout: false, wildcard: true, tiers: IN_PROCESS }),
  ...REGISTRY_DOMAINS.map(([domain, consent, powerful]) =>
    fixed(`registry:${domain}`, { kind: "registry", domain }, WORKER_REGISTRY_CONSENT[domain] ? `Page mechanism: ${consent}. Worker mechanism: ${WORKER_REGISTRY_CONSENT[domain]}` : consent,
      "The mod does not start, because it installs this change as it loads.", { powerful: powerful || Object.hasOwn(WORKER_REGISTRY_CONSENT, domain), canRunWithout: false, tiers: POLICY_CAPABILITIES.has(`registry:${domain}`) || Object.hasOwn(WORKER_REGISTRY_CONSENT, domain) ? ALL_TIERS : IN_PROCESS })),

  /* The management namespace has bounded Worker operations for the eligible
   * grants; broader mechanisms still require first-party page execution. */
  fixed("profiles:manage", { kind: "profiles", action: "manage" }, "Create profiles and switch between them",
    "The mod cannot create profiles or switch between them.", { powerful: true, tiers: ALL_TIERS, namespace: "manage" }),
  fixed("session:control", { kind: "session", action: "control" }, "Ask the game to save your character, return to the title screen, or quit after you confirm. Leaving ends your current session.",
    "The mod cannot save the game, leave it or quit for you.", { powerful: false, tiers: ALL_TIERS, namespace: "manage" }),
  fixed("screens:manage", { kind: "screens", action: "manage" }, "Replace the Mods screen with host-drawn text and choices. The mod can mislead you about mods and settings, but permissions and game controls stay available through the host.",
    "The game's own management screens are shown instead.", { powerful: true, tiers: [...FIRST_PARTY, "worker"], namespace: "manage" }),
  fixed("mod:authoring", { kind: "mod", action: "authoring" }, "Validate and prepare mod content with the game's authoring tools. This permission cannot install or run that content.",
    "The mod cannot check drafts with this game's authoring library.", { powerful: false, tiers: [...FIRST_PARTY, "worker"], namespace: "manage" }),
  fixed("options:manage", { kind: "options", action: "manage" }, "The mod can read and change game options, including cheat options that permanently disqualify a character from scoring",
    "The mod cannot edit cheat options; the options menu still works.", { powerful: true, tiers: ALL_TIERS, namespace: "manage" }),
  /* Install and session loads are two grants: an install arrives switched off,
   * a session load is on as soon as the game reloads. The archive is forgotten
   * with the session; what its records did to a character is not. */
  fixed("mod:install", { kind: "mod", action: "install" }, "Ask the game to install content mods after you confirm their identity and digest. These mods hold only records and tweaks, never code or capabilities, arrive switched off, and cannot replace an existing mod through the Worker door. Repository requests contact GitHub after you confirm.",
    "The mod cannot add mods to your library.", { powerful: true, tiers: [...FIRST_PARTY, "worker"], namespace: "manage" }),
  fixed("mod:session", { kind: "mod", action: "session" }, "Ask the game to load content after you confirm its identity and digest. This content holds only records and tweaks, never code or capabilities. It starts on reload, cannot share an installed mod's id, and ends with this session, though its effects on characters can remain. Repository requests contact GitHub after you confirm.",
    "The mod cannot load test content into this session.", { powerful: true, tiers: [...FIRST_PARTY, "worker"], namespace: "manage" }),
];

const KEBAB_ARG = "[a-z][a-z0-9-]*";
const HOST_ARG = "(?:[a-zA-Z0-9.-]+|\\[[0-9a-fA-F:.]+\\])(?::[0-9]{1,5})?";

/** Thrown by a template's builder when the argument is malformed past its pattern. */
export class CapabilityArgumentError extends Error {}

const TEMPLATE_ENTRIES: readonly TemplateEntry[] = [
  {
    capability: "event:<name>",
    prefix: "event:",
    suffix: "",
    args: [{ name: "name", pattern: KEBAB_ARG, description: "A game event name, such as turn-start." }],
    build: (name) => ({ kind: "event", name }),
    consent: "Observe the \"{name}\" game event",
    withoutIt: "The mod is not told when this event happens.",
    canRunWithout: true,
    powerful: false,
    namespace: "public",
    tiers: ALL_TIERS,
  },
  {
    capability: "state:<domain>.read",
    prefix: "state:",
    suffix: ".read",
    args: [{ name: "domain", pattern: KEBAB_ARG, description: "A known-world domain, such as player or monsters." }],
    build: (domain) => ({ kind: "state", domain, access: "read" }),
    consent: "Read {domain} game state",
    withoutIt: "The mod cannot read this part of the game state.",
    canRunWithout: true,
    powerful: false,
    namespace: "public",
    tiers: ALL_TIERS,
  },
  {
    capability: "network:<host>",
    prefix: "network:",
    suffix: "",
    args: [{
      name: "host",
      pattern: HOST_ARG,
      description: "A host name or address, with an optional port. Without a port it covers the scheme's default port only.",
    }],
    build: (raw) => {
      const host = raw.toLowerCase();
      const port = /:([0-9]+)$/.exec(host.startsWith("[") ? host.slice(host.indexOf("]") + 1) : host)?.[1];
      if (port !== undefined && (Number(port) < 1 || Number(port) > 65535)) {
        throw new CapabilityArgumentError("the port must be between 1 and 65535");
      }
      return { kind: "network", host };
    },
    consent: "Send network requests to {host}",
    withoutIt: "The mod cannot reach this server.",
    canRunWithout: true,
    powerful: true,
    namespace: "public",
    tiers: ALL_TIERS,
  },
];

/** Every capability in the vocabulary, fixed spellings first. */
export const CAPABILITY_VOCABULARY: readonly CapabilityEntry[] = [...FIXED_ENTRIES, ...TEMPLATE_ENTRIES];

/** The public vocabulary: what any tier may declare. Management and truth entries are absent. */
export const PUBLIC_CAPABILITIES: readonly CapabilityEntry[] = CAPABILITY_VOCABULARY.filter(
  (entry) => entry.namespace === "public",
);

const BY_SPELLING: ReadonlyMap<string, FixedEntry> = new Map(FIXED_ENTRIES.map((entry) => [entry.capability, entry]));

/** A capability string matched against the vocabulary. */
export interface CapabilityMatch {
  readonly entry: CapabilityEntry;
  readonly parsed: ParsedCapability;
  /** The argument values by name, for filling the consent text. */
  readonly args: Readonly<Record<string, string>>;
}

/**
 * Match `cap` against the vocabulary. Null for a string the vocabulary does not
 * know. Throws CapabilityArgumentError when the shape matches and the argument
 * does not make sense (a network port out of range).
 */
export function matchCapability(cap: string): CapabilityMatch | null {
  const known = BY_SPELLING.get(cap);
  if (known) return { entry: known, parsed: known.parsed, args: {} };
  for (const entry of TEMPLATE_ENTRIES) {
    if (!cap.startsWith(entry.prefix) || !cap.endsWith(entry.suffix)) continue;
    const value = cap.slice(entry.prefix.length, cap.length - entry.suffix.length);
    const arg = entry.args[0];
    if (arg === undefined || !new RegExp(`^(?:${arg.pattern})$`).test(value)) continue;
    const parsed = entry.build(value);
    const shown = parsed.kind === "network" ? parsed.host : value;
    return { entry, parsed, args: { [arg.name]: shown } };
  }
  return null;
}

/** The consent sentence for a matched capability, with its argument filled in. */
export function consentText(match: CapabilityMatch): string {
  return match.entry.consent.replace(/\{([a-z]+)\}/g, (whole, name: string) => match.args[name] ?? whole);
}

const TRUTH_PARSED: readonly string[] = FIXED_ENTRIES
  .filter((entry) => entry.namespace === "truth")
  .map((entry) => JSON.stringify(entry.parsed));

/**
 * True when `cap` (a string, or its parsed form) is in the `truth` namespace.
 * Every truth capability has a fixed spelling, so no template can produce one.
 */
export function isTruthCapability(cap: string | ParsedCapability): boolean {
  return typeof cap === "string"
    ? BY_SPELLING.get(cap)?.namespace === "truth"
    : TRUTH_PARSED.includes(JSON.stringify(cap));
}

/** True when `cap` is in the public vocabulary. A management or truth capability is not. */
export function isPublicCapability(cap: string): boolean {
  try {
    return matchCapability(cap)?.entry.namespace === "public";
  } catch {
    return false;
  }
}

/** The tiers that may hold `cap`; empty for a string the vocabulary does not know. */
export function capabilityTiers(cap: string): readonly CapabilityTier[] {
  try {
    return matchCapability(cap)?.entry.tiers ?? [];
  } catch {
    return [];
  }
}

interface WorkerRegistrySchemas {
  effect: { readonly code: string | number; readonly program: readonly (
    { readonly op: "heal" | "damage"; readonly amount: number } | { readonly op: "message"; readonly text: string })[] };
  room: { readonly name: string; readonly primitive: "simple" | "circular" | "overlap" | "crossed" | "large" };
  profile: { readonly name: string; readonly base: string; readonly minLevel: number; readonly alloc: number };
  blow: { readonly name: string; readonly damage: number; readonly obvious: boolean };
  glyph: { readonly kind: "template" | "vault"; readonly glyph: string; readonly source: string };
  randart: { readonly table: "abilities" | "prep"; readonly key: number; readonly toH: number; readonly toD: number; readonly toA: number };
  vocab: { readonly kind: string; readonly term: string; readonly label: string };
  menu: { readonly id: string; readonly rows: readonly { readonly id: string; readonly label: string; readonly hidden: boolean }[] };
}

declare module "./api2/domains.js" {
  interface ModApi2 {
    /** Worker declarations contain data; synchronous callbacks stay with the host. */
    readonly registry?: { readonly [K in keyof WorkerRegistrySchemas]?: {
      declare(value: WorkerRegistrySchemas[K]): import("./api2/result.js").Api2Call<null>;
    } };
  }
}
