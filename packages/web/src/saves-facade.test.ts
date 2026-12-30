import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { CapabilitySet } from "@rpgm-tools/neo-angband-mod-sdk";
import { createModSaves, workerSaveAccess, type SavesDoorDeps } from "./saves-facade";
import { modPluginContext } from "./mod-context";
import { deleteSlot, listRoster, onRosterChange, setRosterStorage, writeSlot, type CharMeta } from "./roster";

const alice: CharMeta = {
  id: "alice", name: "Alice", race: "Human", cls: "Mage", sex: "",
  level: 12, depth: 7, maxDepth: 9, turn: 400, alive: true, updatedAt: 200,
};
const bob: CharMeta = { ...alice, id: "bob", name: "Bob", alive: false, updatedAt: 100 };

function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

function deps(over: Partial<SavesDoorDeps> = {}): SavesDoorDeps {
  return {
    listRoster: vi.fn(listRoster),
    load: vi.fn(async () => ({ ok: true as const })),
    rename: vi.fn(() => ({ ok: true as const })),
    confirmDelete: vi.fn(async () => true),
    deleteSlot: vi.fn(deleteSlot),
    activeSlot: vi.fn(() => null),
    namePinned: vi.fn(() => false),
    ...over,
  };
}

afterEach(() => setRosterStorage(null));

describe("mod saves facade", () => {
  it("keeps the guarded host load door when the context wraps controller resume", () => {
    const door = deps({ create: () => ({ ok: true }) });
    const saves = createModSaves(door);
    const capabilities = CapabilitySet.fromManifest({ id: "probe", name: "Probe", version: "1.0.0", shape: "plugin", capabilities: ["saves:manage"] });
    const context = modPluginContext("probe", {}, undefined, {}, { capabilities, saves });
    expect(context.saves).not.toBe(saves);
    expect(workerSaveAccess(context.saves!)).toBe(door);
  });

  it.each([["sideloaded", "worker"], ["first-party", "worker"], ["first-party", "page"]])("names a %s %s controller in the second dialog", async (trust, execution) => {
    const source = readFileSync(new URL("./main.ts", import.meta.url), "utf8");
    const gate = source.match(/async function confirmControllerActivation\(id: string\): Promise<boolean> \{[\s\S]*?\n\}/u)?.[0];
    if (!gate) throw new Error("The controller consent gate was not found.");
    const candidate = { id: "probe", manifest: { name: "Probe" }, tier: { trust, execution } };
    const legacy = vi.fn(async () => true);
    const draw = vi.fn(async () => false);
    const run = new Function("controllerCandidates", "confirmBorgActivation", "drawModControllerConsent", `${gate.replace("(id: string): Promise<boolean>", "(id)")}\nreturn confirmControllerActivation("probe");`) as (candidates: () => unknown[], legacyCallback: typeof legacy, drawCallback: typeof draw) => Promise<boolean>;
    expect(await run(() => [candidate], legacy, draw)).toBe(false);
    expect(draw).toHaveBeenCalledExactlyOnceWith("probe", "Probe");
    expect(legacy).not.toHaveBeenCalled();
    const rollOn = source.match(/else if \(rollOnAutoplayerId === loaded.id\) \{([\s\S]*?)\n {4}\}/u)?.[1];
    expect(rollOn).toContain("pendingAutoplayerInstall = { loaded, install }");
    expect(rollOn).toContain('loaded.tier.execution !== "worker"');
    expect(rollOn).toContain("sessionFacts.newCharacter");
    expect(source).toContain(".then(confirmPendingAutoplayerInstall)");
  });
  it("exposes roster change events only through the saves facade", () => {
    const backing = storage();
    setRosterStorage(backing);
    const events: unknown[] = [];
    const door = createModSaves(deps({ onChange: onRosterChange }));
    const off = door.onChange!((event) => { events.push(event); });
    try {
      expect(writeSlot("alice", "AAAA", alice)).toBe(true);
      expect(writeSlot("alice", "BBBB", { ...alice, name: "New" })).toBe(true);
      expect(events).toEqual([{ kind: "rename", id: "alice", key: "alice", name: "New" }]);
    } finally { off(); }
  });
  it("lists frozen entries from the roster's own ordered metadata", async () => {
    const backing = storage();
    setRosterStorage(backing);
    backing.setItem("neo-angband-roster", JSON.stringify([bob, alice]));
    const door = deps();
    const result = await createModSaves(door).list();
    expect(door.listRoster).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: true, entries: [
      { id: "alice", name: "Alice", race: "Human", cls: "Mage", level: 12, depth: 7, dead: false, lastPlayed: 200 },
      { id: "bob", name: "Bob", race: "Human", cls: "Mage", level: 12, depth: 7, dead: true, lastPlayed: 100 },
    ] });
    if (result.ok) {
      expect(Object.isFrozen(result.entries)).toBe(true);
      expect(result.entries.every(Object.isFrozen)).toBe(true);
    }
  });

  it("routes load through the host callback and refuses tombstones", async () => {
    const door = deps({ listRoster: vi.fn(() => [alice, bob]) });
    const saves = createModSaves(door);
    expect(await saves.load("alice")).toEqual({ ok: true });
    expect(door.load).toHaveBeenCalledExactlyOnceWith("alice");
    expect(await saves.load("bob")).toEqual({ ok: false, reason: "This character has died." });
    expect(door.load).toHaveBeenCalledTimes(1);
  });

  it("renames only the character in play, through the game's own rename", async () => {
    const backing = storage();
    setRosterStorage(backing);
    backing.setItem("neo-angband-roster", JSON.stringify([alice]));
    const idle = deps();
    expect(await createModSaves(idle).rename("alice", "New")).toMatchObject({ ok: false });
    expect(idle.rename).not.toHaveBeenCalled();
    const door = deps({ activeSlot: vi.fn(() => "alice") });
    const saves = createModSaves(door);
    expect(await saves.rename("alice", "  New  ")).toEqual({ ok: true });
    expect(door.rename).toHaveBeenCalledExactlyOnceWith("alice", "New");
    expect(await saves.rename("alice", " ")).toMatchObject({ ok: false });
    expect(door.rename).toHaveBeenCalledTimes(1);
  });

  it("renames a character not in play inside its stored save, when the host can", async () => {
    const backing = storage();
    setRosterStorage(backing);
    backing.setItem("neo-angband-roster", JSON.stringify([alice]));
    const renameStored = vi.fn(() => ({ ok: true as const }));
    const door = deps({ activeSlot: vi.fn(() => "bob"), renameStored });
    const saves = createModSaves(door);
    expect(await saves.rename("alice", " Stored ")).toEqual({ ok: true });
    expect(renameStored).toHaveBeenCalledExactlyOnceWith("alice", "Stored");
    expect(door.rename).not.toHaveBeenCalled();
    expect(await saves.rename("alice", "")).toMatchObject({ ok: false });
    expect(renameStored).toHaveBeenCalledTimes(1);
  });

  it("refuses the active slot and requires host confirmation", async () => {
    const backing = storage();
    setRosterStorage(backing);
    backing.setItem("neo-angband-roster", JSON.stringify([alice]));
    const active = deps({ activeSlot: () => "alice" });
    expect(await createModSaves(active).delete("alice")).toMatchObject({ ok: false });
    expect(active.confirmDelete).not.toHaveBeenCalled();
    expect(active.deleteSlot).not.toHaveBeenCalled();

    const cancelled = deps({ confirmDelete: vi.fn(async () => false) });
    expect(await createModSaves(cancelled).delete("alice")).toMatchObject({ ok: false });
    expect(cancelled.deleteSlot).not.toHaveBeenCalled();
    const confirmed = deps();
    expect(await createModSaves(confirmed).delete("alice")).toEqual({ ok: true });
    expect(confirmed.confirmDelete).toHaveBeenCalledExactlyOnceWith(alice);
    expect(confirmed.deleteSlot).toHaveBeenCalledExactlyOnceWith("alice");
  });

  it("starts creation through the host, passing a character to start from", async () => {
    const create = vi.fn(() => ({ ok: true as const }));
    const saves = createModSaves(deps({ create }));
    expect(await saves.create!()).toEqual({ ok: true });
    expect(create).toHaveBeenLastCalledWith(undefined);
    const like = { race: "Dwarf", cls: "Priest", name: "Gimli", stats: [17, 10, 16, 12, 17] };
    expect(await saves.create!({ like })).toEqual({ ok: true });
    expect(create).toHaveBeenLastCalledWith(like);
    expect(await saves.create!({ like: { race: "Dwarf" } as never })).toMatchObject({ ok: false });
    expect(createModSaves(deps()).create).toBeUndefined();
  });

  it("is absent without saves:manage, including before a game exists", () => {
    const make = (capabilities: string[]) => CapabilitySet.fromManifest({
      id: "saves-test", name: "Saves test", version: "1.0.0", shape: "plugin",
      capabilities,
    });
    const saves = createModSaves(deps());
    expect(modPluginContext("plain", {}, undefined, {}, { capabilities: make([]), saves }).saves).toBeUndefined();
    expect(modPluginContext("roster", {}, undefined, {}, { capabilities: make(["saves:manage"]), saves }).saves).toBe(saves);
  });
});
