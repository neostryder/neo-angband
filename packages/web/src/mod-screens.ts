/**
 * The game's management screens, with live legacy handlers and data-only Worker presenters.
 *
 * A mod holding `screens:manage` names the screens it draws; the game opens the
 * mod's handler where it would have opened its own. A handler that rejects, or a
 * screen nobody took, falls back to the game's screen, so a mod that fails to open
 * never leaves the player without a way to manage mods.
 */
import type { Api2ScreenHandler, Api2ScreenKey } from "@rpgm-tools/neo-angband-mod-sdk";
import { log } from "./logging";
import { workerManagementOwner } from "./mod-worker/presenters";
import { isCoreDrawn, withCoreDrawing } from "./core-drawn";
import { suspendModPanels } from "./panel-runtime";

const SCREEN_KEYS: readonly Api2ScreenKey[] = ["mods"];

interface Taken {
  readonly modId: string;
  readonly handler: Api2ScreenHandler;
}

const taken = new Map<Api2ScreenKey, Taken>();

export function isScreenKey(key: string): key is Api2ScreenKey {
  return (SCREEN_KEYS as readonly string[]).includes(key);
}

/** The screen a mod already holds that blocks this request, or null. */
export function screenHeldByOther(modId: string, keys: readonly Api2ScreenKey[]): Api2ScreenKey | null {
  for (const key of keys) {
    const held = taken.get(key);
    if (held && held.modId !== modId) return key;
  }
  return null;
}

/** Hold these screens for the mod; the returned function lets them go. */
export function takeScreens(modId: string, handlers: Partial<Record<Api2ScreenKey, Api2ScreenHandler>>): () => void {
  const mine: Api2ScreenKey[] = [];
  for (const key of SCREEN_KEYS) {
    const handler = handlers[key];
    if (typeof handler !== "function") continue;
    taken.set(key, { modId, handler });
    mine.push(key);
  }
  return () => {
    for (const key of mine) if (taken.get(key)?.modId === modId) taken.delete(key);
  };
}

/** The result indicates whether the screen opened or, with a deferral callback, whether the run was queued. */
export async function openTakenScreen(key: Api2ScreenKey, defer?: (run: () => Promise<boolean>) => void): Promise<boolean> {
  if (isCoreDrawn("core:mods")) return false;
  const worker = key === "mods" ? workerManagementOwner() : undefined;
  const held = taken.get(key);
  const run = worker ?? (held && (async () => {
    if (taken.get(key) !== held) return false;
    try {
      return (await held.handler()) !== false;
    } catch (err) {
      log.error("mods", `${held.modId} could not open the ${key} screen; the game's own screen opens instead:`, err);
      return false;
    }
  }));
  if (!run) return false;
  if (!defer) return run();
  defer(run);
  return true;
}

/** Forget every hold (tests and a full reload). */
export function resetTakenScreens(): void {
  taken.clear();
}

/** The fallback keeps permission navigation outside every mod presentation grant. */
export async function withHostManagementScreen<T>(run: () => Promise<T>): Promise<T> {
  const restore = suspendModPanels();
  try { return await withCoreDrawing(run); }
  finally { restore(); }
}
