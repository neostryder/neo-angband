// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "@typescript/typescript6";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CapabilitySet, MOD_PERMISSION_TEXT, type Api2ModDefinition, type ModApi2 } from "@rpgm-tools/neo-angband-mod-sdk";
import { gameMenuEntries, gameMenuFooter } from "./game-menu";
import { log } from "./logging";
import { createApi2Host, disposeApi2Host } from "./mod-api2-host";
import { modPluginContext } from "./mod-context";
import { openTakenScreen, withHostManagementScreen } from "./mod-screens";
import { menuRegistry } from "./menu-registry";
import { setMenuPresenter } from "./menu-runtime";
import { showTitleScreen } from "./news";
import { MENU_ACTION, selectFromMenu, type SelectMenuOptions } from "./overlay";
import { createModUi, modPresentationSuspended, resetModPanels, setModHostDialogOpen } from "./panel-runtime";
import { installModWorkerBootstrap, type WorkerScope } from "./mod-worker/bootstrap";
import { startModWorker, type ModWorkerLike, type WorkerApiOptions } from "./mod-worker/host";
import { MOD_WORKER_PROTOCOL_VERSION, type HostToModWorker, type ModWorkerToHost } from "./mod-worker/protocol";
import type { ModPanel } from "./mod-plugin";
import type { GlyphTerm } from "./term";

const grants = ["ui:menu.row", "ui:panel.mount"];
const apis: ModApi2[] = [];
const cleanups: Array<() => void> = [];

function host(options?: WorkerApiOptions): ModApi2 {
  const capabilities = CapabilitySet.fromManifest({ id: "probe", name: "Probe", version: "1.0.0", shape: "plugin", capabilities: grants });
  const api = createApi2Host(modPluginContext("probe", {}, undefined, {}, { capabilities }), { grants: capabilities, ...options, execution: options ? "worker" : "in-process" });
  apis.push(api);
  return api;
}

function worker(definition: Api2ModDefinition) {
  const scope: WorkerScope = {
    onmessage: null,
    postMessage: (message: ModWorkerToHost) => {
      const copy = structuredClone(message);
      queueMicrotask(() => transport.onmessage?.({ data: copy } as MessageEvent<unknown>));
    },
  };
  const transport: ModWorkerLike = {
    onmessage: null,
    onerror: null,
    postMessage: (message: HostToModWorker) => {
      const copy = structuredClone(message);
      queueMicrotask(() => scope.onmessage?.({ data: copy } as MessageEvent<HostToModWorker>));
    },
    terminate: () => {},
  };
  installModWorkerBootstrap(scope, MOD_WORKER_PROTOCOL_VERSION, () => Promise.resolve({ default: definition }), MOD_PERMISSION_TEXT);
  const session = startModWorker(transport, { id: "probe", entryUrl: "staged:entry", grants, flags: {}, engine: "9.9.9", newCharacter: false, net: false, api: host });
  cleanups.push(() => session.teardown());
  return session;
}

function term(): GlyphTerm {
  return { size: () => ({ cols: 80, rows: 24 }), clear: () => {}, print: () => {}, prt: () => {}, eraseToEol: () => {}, onCellTap: () => {} } as unknown as GlyphTerm;
}

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  for (const api of apis.splice(0)) disposeApi2Host(api);
  setModHostDialogOpen(false);
  resetModPanels();
  setMenuPresenter(null);
  menuRegistry.clear();
  document.body.replaceChildren();
});

describe.each(["in-process", "worker"])("%s Game-menu panels", (execution) => {
  it.each(["keyboard", "terminal picker", "presenter"])("mounts a panel after the %s closes its modal", async (picker) => {
    let mounted: unknown;
    const register = async (api: ModApi2) => {
      await api.ui.gameMenu.register("loadouts", "Loadouts...", async () => {
        mounted = await api.ui.mount({ id: "loadouts", modal: true, root: { type: "text", text: "Loadouts" } });
      });
    };
    if (execution === "worker") {
      const session = worker({ api: ">=2.0.0 <3.0.0", start: register });
      await session.ready;
      session.start();
      await vi.waitFor(() => expect(menuRegistry.transform("core:game-menu", [])).toHaveLength(1));
    } else {
      await register(host());
    }
    const row = menuRegistry.transform("core:game-menu", [])[0]!;
    let action: (() => Promise<void>) | undefined;
    const extra: SelectMenuOptions = { onModAction: (run) => { action = run; } };
    if (picker === "terminal picker") extra.terminalPicker = async () => row.id;
    if (picker === "presenter") setMenuPresenter({ id: "skin", presenter: { ask: async () => ({ kind: "choose", choice: row.id }) } });
    setModHostDialogOpen(true);
    const selected = selectFromMenu(term(), "core:game-menu", "Game menu", [], undefined, extra);
    if (picker === "keyboard") window.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true, cancelable: true }));
    expect(await selected).toBe(MENU_ACTION);
    setModHostDialogOpen(false);
    await action?.();
    await vi.waitFor(() => expect(mounted).toEqual({ ok: true, value: { panelId: "loadouts" } }));
    const container = document.querySelector<HTMLElement>('[role="dialog"][aria-label="probe:loadouts"]');
    expect(container).not.toBeNull();
    expect(container!.style.visibility).not.toBe("hidden");
  });
});

it("names a host dialog when it refuses a panel", () => {
  setModHostDialogOpen(true);
  expect(() => createModUi("probe").openPanel({ id: "loadouts", modal: true })).toThrow('panel "loadouts": the game has a dialog open; open it again afterwards');
});

it("keeps the permission wording while a real permission menu is open", async () => {
  setModHostDialogOpen(true);
  const selected = selectFromMenu(term(), "core:mod-permission-choice", "Mod permissions", [{ label: "Cancel" }]);
  expect(() => createModUi("probe").openPanel({ id: "loadouts", modal: true })).toThrow('panel "loadouts": the game is asking the player about mod permissions; open it again afterwards');
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
  expect(await selected).toBeNull();
});

const mainSource = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "main.ts"), "utf8");

function modsMenuHarness() {
  // main.ts boots the game on import, so the test supplies the menu branches' host dependencies.
  const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
  const findFunction = (name: string) => source.statements.find((statement): statement is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(statement) && statement.name?.text === name)!;
  const titleLoop = findFunction("bootMenus").body!.statements.find(ts.isForStatement)!;
  const modsChoice = (titleLoop.statement as ts.Block).statements.find((statement) =>
    ts.isIfStatement(statement) && statement.expression.getText(source) === 'choice === "mods"')!;
  const surface = term();
  const reloadAfterModChange = vi.fn();
  const runModManager = vi.fn(async (_term, deps: { requestReload: (opts: object) => void }, _opts?: { fromTitle: true }) => {
    expect(modPresentationSuspended()).toBe(true);
    deps.requestReload({});
  });
  const maybeTitle = vi.fn().mockImplementationOnce(() => showTitleScreen(surface, {
    canLoad: false, canOpen: false, canQuit: false, canInstall: false, canUpdate: false, updateReady: false,
  })).mockResolvedValue(null);
  const select = vi.fn<typeof selectFromMenu>().mockImplementationOnce(selectFromMenu).mockResolvedValue(null);
  const deps = {
    term: surface, maybeTitle, runModManager, reloadAfterModChange, openTakenScreen, withHostManagementScreen,
    modManagerDeps: async () => ({ requestReload: reloadAfterModChange }), withUnfilteredSystemScreen: (run: () => Promise<void>) => run(),
    gameMenuEntries, gameMenuFooter, desktopQuitAvailable: () => false, installedFrontend: { views: [] },
    selectFromMenu: select, MENU_ACTION, setModHostDialogOpen, subwindowShell: { setModalActive: vi.fn() },
    controlSurface: { push: () => ({ dispose: vi.fn() }), refreshCommands: vi.fn() },
    cancelAction: vi.fn(), renderBackground: vi.fn(),
  };
  const functions = ["adjustModalDepth", "openModal", "openModManager", "openGameMenu", "gameMenuOnce"];
  const emitted = ts.transpileModule(`
    let modalDepth = 0;
    let gameMenuCursor = 0;
    ${functions.map((name) => findFunction(name).getText(source)).join("\n")}
    async function openTitleMods() {
      for (;;) {
        const choice = await openModal(maybeTitle);
        ${modsChoice.getText(source)}
        return;
      }
    }
    return { openGameMenu, openTitleMods };
  `, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
  const menus = new Function(...Object.keys(deps), emitted)(...Object.values(deps)) as {
    openGameMenu: () => Promise<void>;
    openTitleMods: () => Promise<void>;
  };
  return { menus, maybeTitle, reloadAfterModChange, runModManager, select };
}

describe.each(["Game menu", "title screen"])("Mods from the %s", (entry) => {
  it.each(["panel", "no taker", "failed handler", "declined handler"])("handles %s and returns to the parent menu", async (mode) => {
    const caps = CapabilitySet.fromManifest({ id: "probe", name: "Probe", version: "1.0.0", shape: "plugin", capabilities: ["screens:manage", "ui:panel.mount"] });
    const ctx = modPluginContext("probe", {}, undefined, {}, { capabilities: caps });
    const api = createApi2Host(ctx, {
      grants: caps, tier: "first-party", firstParty: { manage: true },
    });
    apis.push(api);
    const fault = vi.spyOn(log, "error").mockImplementation(() => {});
    cleanups.push(() => fault.mockRestore());
    const error = new Error("manager failed");
    let panel: ModPanel | undefined;
    const handler = vi.fn(async (): Promise<void | false> => {
      if (mode === "failed handler") throw error;
      if (mode === "declined handler") return false;
      panel = ctx.ui!.openPanel({ id: "manager", modal: true });
      return panel.closed;
    });
    if (mode !== "no taker") {
      expect(await api.manage!.screens.take({ mods: handler })).toEqual({ ok: true, value: null });
    }

    const { menus, maybeTitle, reloadAfterModChange, runModManager, select } = modsMenuHarness();
    const fromTitle = entry === "title screen";
    const opened = fromTitle ? menus.openTitleMods() : menus.openGameMenu();
    expect(modPresentationSuspended()).toBe(true);
    window.dispatchEvent(new KeyboardEvent("keydown", { key: fromTitle ? "M" : "j", bubbles: true, cancelable: true }));
    if (mode === "panel") {
      await vi.waitFor(() => expect(panel || runModManager.mock.calls.length).toBeTruthy());
      expect(panel).toBeDefined();
      const container = document.querySelector<HTMLElement>('[role="dialog"][aria-label="probe:manager"]');
      expect(container?.style.visibility).toBe("");
      panel!.close();
    }
    await opened;

    expect(fromTitle ? maybeTitle : select).toHaveBeenCalledTimes(2);
    expect(handler).toHaveBeenCalledTimes(mode === "no taker" ? 0 : 1);
    if (mode === "panel") {
      expect(runModManager).not.toHaveBeenCalled();
    } else {
      expect(runModManager).toHaveBeenCalledExactlyOnceWith(expect.anything(), expect.anything(), fromTitle ? { fromTitle: true } : undefined);
      expect(reloadAfterModChange).toHaveBeenCalledExactlyOnceWith(fromTitle ? { resume: false } : {});
    }
    if (mode === "failed handler") {
      expect(fault).toHaveBeenCalledExactlyOnceWith("mods", "probe could not open the mods screen; the game's own screen opens instead:", error);
    } else {
      expect(fault).not.toHaveBeenCalled();
    }
  });
});
