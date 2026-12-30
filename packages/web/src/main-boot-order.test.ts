import { readFileSync } from "node:fs";
import ts from "@typescript/typescript6";
import { describe, expect, it, vi } from "vitest";
import { coreOnlyManifest, inputToken, Rng, StoreBehaviourRegistry, TvalRegistry, type ModRegistryHost, type TvalValueAdjustContext } from "@rpgm-tools/neo-angband-core";
import { CapabilitySet, type Api2PolicyRegistrations } from "@rpgm-tools/neo-angband-mod-sdk";
import { installApi2PolicyRegistrations } from "./mod-api2-shim";
import type { ModPlugin } from "./mod-plugin";
import { createIntentGate } from "./intent-gate";
import { gameplayIntents } from "./mod-gameplay-intents";
import { ModHealthMonitor } from "./mod-health";
import { recordControllerUse } from "./mod-controller-record";

const mainSource = readFileSync(new URL("./main.ts", import.meta.url), "utf8");

describe("end-screen turn tail", () => {
  it.each(["death", "retirement", "winner"])("leaves the %s modal as the last drawing", (ending) => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const advance = source.statements.find((statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === "continueAdvance")!;
    const branch = advance.body!.statements.find((statement): statement is ts.IfStatement =>
      ts.isIfStatement(statement) && statement.expression.getText(source) === "status === LOOP_STATUS.DEAD")!;
    const modal = branch.thenStatement.getText(source).indexOf("void openModal(");
    const tail = branch.thenStatement.getText(source).slice(modal);
    const draws: string[] = [];
    const emitted = ts.transpileModule(`function tick(dead) { if (dead) { ${tail.slice(0, tail.lastIndexOf("}"))} } render(); } return tick;`, {
      compilerOptions: { target: ts.ScriptTarget.ESNext },
    }).outputText;
    const tick = new Function("openModal", "showTombstone", "runDeathMenu", "diedFrom", "render", emitted)(
      (paint: () => void) => paint(), () => { draws.push(ending); return new Promise(() => undefined); },
      () => undefined, ending, () => draws.push("map"),
    ) as (dead: boolean) => void;
    tick(true);
    expect(draws).toEqual([ending]);
    draws.length = 0;
    tick(false);
    expect(draws).toEqual(["map"]);
  });
});

function controllerHarness(command: () => unknown = () => null, save: () => void = () => undefined) {
  const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
  const install = source.statements.find((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) && statement.name?.text === "finishAutoplayerInstall")!;
  let latched: () => unknown = () => undefined;
  let tick: () => void = () => undefined;
  let answer: unknown;
  const health = new ModHealthMonitor();
  const uninstall = vi.fn(); const teardown = vi.fn();
  const snapshot = { phase: () => "play", prompt: () => null as unknown, viewDeps: () => ({}) };
  const manifest = coreOnlyManifest();
  const deps = {
    state: { actor: { player: { noscore: 0 } }, turn: 0, chunk: { depth: 1 } }, game: { manifest },
    consentBinding: () => "bound", defaultModStore: () => ({ sawUnreviewedNotice: () => true, getConsent: () => ["input:controller", "input:intent"] }),
    workerPlugins: new Map([["probe", { teardown }]]), modHealth: () => health,
    installController: vi.fn((_state: unknown, controller: () => unknown) => { latched = controller; return { uninstall }; }),
    modSnapshotSource: snapshot, createIntentGate, gameplayIntents, inputToken, structuredClone,
    registry: { has: () => true, codes: () => ["hold", "walk"] },
    CapabilitySet: { fromManifest: () => ({ has: () => true }) },
    announceDriver: vi.fn(), recordControllerUse, autosave: save,
    log: { info: vi.fn(), error: vi.fn() }, showAutoplayerBanner: vi.fn(), hideAutoplayerBanner: vi.fn(),
    setInterval: (callback: () => void) => { tick = callback; return 1; }, clearInterval: vi.fn(),
    advance: () => { answer = latched(); }, storeModalActive: false, modalDepth: 0, dead: false, scoresOpen: false,
    AUTOPLAYER_SPEED_MS: {}, say: vi.fn(), render: vi.fn(), t: () => "keyboard back", reportModFault: vi.fn(), faultMessage: String,
  };
  const emitted = ts.transpileModule(`let installedController = null; let installedControllerSpeed = null; let stopInstalledController = null; let MOD_AUTOPLAYER_TICK_MS = 120;
let liveAutoplayerContinuation = null; let autoplayerDeathSlot = null;
${install.getText(source)}
return { install: finishAutoplayerInstall, stop: () => stopInstalledController("Escape"), installed: () => installedController };`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
  const runtime = new Function(...Object.keys(deps), emitted)(...Object.values(deps)) as { install: (...args: unknown[]) => void; stop: () => void; installed: () => unknown };
  runtime.install({ id: "probe", manifest: { name: "Probe", version: "1" }, tier: { trust: "sideloaded", execution: "worker" }, permissionBinding: "bound", api: 2 }, { controller: command });
  return { runtime, health, uninstall, teardown, snapshot, manifest, drive: () => { tick(); return answer; } };
}

describe("main controller boundaries", () => {
  it.each(["sideloaded", "first-party"])("checks consent and binding for a %s controller candidate", (trust) => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const candidates = source.statements.find((statement): statement is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(statement) && statement.name?.text === "controllerCandidates")!;
    const loaded = { id: "probe", tier: { trust }, permissionBinding: "bound" };
    let consent = ["input:controller", "input:intent"];
    let binding = "bound";
    const deps = { activeModCode: () => ({ plugins: [loaded] }), workerControllers: new Map(),
      consentBinding: () => binding, defaultModStore: () => ({ getConsent: () => consent }) };
    const emitted = ts.transpileModule(`${candidates.getText(source)}; return controllerCandidates;`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const read = new Function(...Object.keys(deps), emitted)(...Object.values(deps)) as () => unknown[];
    expect(read()).toEqual([loaded]);
    consent = ["input:intent"];
    expect(read()).toEqual([]);
    consent = ["input:controller", "input:intent"];
    binding = "changed";
    expect(read()).toEqual([]);
  });

  it.each([true, false])("asks the public controller dialog on profile roll-on and honors its answer %s", async (accepted) => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const functions = ["controllerCandidates", "confirmControllerActivation", "confirmPendingAutoplayerInstall"].map((name) =>
      source.statements.find((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) && statement.name?.text === name)!);
    const loop = source.statements.find((statement) => ts.isForOfStatement(statement) && statement.expression.getText(source) === "controllerCandidates()")!;
    const loaded = { id: "probe", manifest: { name: "Probe" }, tier: { trust: "sideloaded" }, permissionBinding: "bound",
      plugin: { controller: () => () => null } };
    const drawModControllerConsent = vi.fn(async () => accepted);
    const finishAutoplayerInstall = vi.fn(); const reportModFault = vi.fn();
    const deps = { activeModCode: () => ({ plugins: [loaded] }), workerControllers: new Map(),
      consentBinding: () => "bound", defaultModStore: () => ({ getConsent: () => ["input:controller", "input:intent"] }),
      drawModControllerConsent, finishAutoplayerInstall, reportModFault, confirmBorgActivation: vi.fn(),
      currentOrPendingAutoplayerId: () => null, modHealth: () => ({ run: (_id: string, _site: string, run: () => unknown) => run() }),
      modPluginContext: () => ({}), folderRuleFlags: new Map(), state: {}, modOwnFiles: () => ({}), sessionFacts: {},
      CapabilitySet: { fromManifest: () => ({}) }, controllerInstallOf: (controller: unknown) => ({ controller }),
      rollOnHeldForBirth: null, rollOnAutoplayerId: "probe", justConfirmedAutoplayerId: null, autoplayerConfirmationKey: () => "probe",
      incomingAutoplayerContinuation: null,
      openModal: (run: () => unknown) => run(), say: vi.fn(), t: (_key: string, fallback: string) => fallback, render: vi.fn(),
      log: { error: vi.fn() }, faultMessage: String };
    const emitted = ts.transpileModule(`let pendingAutoplayerInstall = null;
${functions.map((fn) => fn.getText(source)).join("\n")}
${loop.getText(source)}
return { pending: () => pendingAutoplayerInstall, confirm: confirmPendingAutoplayerInstall };`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const runtime = new Function(...Object.keys(deps), emitted)(...Object.values(deps)) as { pending: () => unknown; confirm: () => Promise<void> };
    expect(runtime.pending()).toMatchObject({ loaded });
    expect(finishAutoplayerInstall).not.toHaveBeenCalled();
    await runtime.confirm();
    expect(drawModControllerConsent).toHaveBeenCalledExactlyOnceWith("probe", "Probe");
    expect(finishAutoplayerInstall).toHaveBeenCalledTimes(accepted ? 1 : 0);
    expect(reportModFault).not.toHaveBeenCalled();
    expect(runtime.pending()).toBeNull();
  });

  it.each([
    { name: "the next character", stage: "resume", slot: "successor", profile: "main", digest: "current", newCharacter: true, worker: false, resumes: true },
    { name: "an ordinary load", stage: "resume", slot: "successor", profile: "main", digest: "current", newCharacter: false, worker: false, resumes: false },
    { name: "another slot", stage: "resume", slot: "other", profile: "main", digest: "current", newCharacter: true, worker: false, resumes: false },
    { name: "another profile", stage: "resume", slot: "successor", profile: "other", digest: "current", newCharacter: true, worker: false, resumes: false },
    { name: "a changed payload", stage: "resume", slot: "successor", profile: "main", digest: "changed", newCharacter: true, worker: false, resumes: false },
    { name: "an unaccepted birth", stage: "birth", slot: "successor", profile: "main", digest: "current", newCharacter: true, worker: false, resumes: false },
    { name: "a Worker", stage: "resume", slot: "successor", profile: "main", digest: "current", newCharacter: true, worker: true, resumes: false },
  ])("honors or requests consent for $name", ({ stage, slot, profile, digest, newCharacter, worker, resumes }) => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const key = source.statements.find((item): item is ts.FunctionDeclaration => ts.isFunctionDeclaration(item) && item.name?.text === "continuationKey")!;
    const loop = source.statements.find((item) => ts.isForOfStatement(item) && item.expression.getText(source) === "controllerCandidates()")!;
    const loaded = { id: "probe", manifest: { name: "Probe" }, tier: { trust: "first-party", execution: worker ? "worker" : "in-process" },
      plugin: { controller: () => ({ controller: () => null, onDeath: "end" }) } };
    const finishAutoplayerInstall = vi.fn();
    const deps = {
      controllerCandidates: () => [loaded], consentBinding: () => digest, profileStore: { activeId: () => profile },
      attachedSlot: () => slot, sessionFacts: { newCharacter }, incomingAutoplayerContinuation: JSON.stringify([stage, "probe", "successor", "main", "current"]),
      rollOnAutoplayerId: "probe", rollOnHeldForBirth: null, justConfirmedAutoplayerId: null, autoplayerConfirmationKey: () => "probe",
      finishAutoplayerInstall, currentOrPendingAutoplayerId: () => null, modHealth: () => ({ run: (_id: string, _site: string, run: () => unknown) => run() }),
      modPluginContext: () => ({}), folderRuleFlags: new Map(), state: {}, modOwnFiles: () => ({}),
      CapabilitySet: { fromManifest: () => ({}) }, controllerInstallOf: (install: unknown) => install,
      reportModFault: vi.fn(), log: { error: vi.fn() }, faultMessage: String,
    };
    const emitted = ts.transpileModule(`let pendingAutoplayerInstall = null;
let liveAutoplayerContinuation = null;
${key.getText(source)}
${loop.getText(source)}
return { pendingAutoplayerInstall, liveAutoplayerContinuation };`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const result = new Function(...Object.keys(deps), emitted)(...Object.values(deps));
    expect(deps.reportModFault).not.toHaveBeenCalled();
    expect(finishAutoplayerInstall).toHaveBeenCalledTimes(resumes ? 1 : 0);
    expect(result.pendingAutoplayerInstall).toEqual(resumes ? null : expect.objectContaining({ loaded }));
    expect(result.liveAutoplayerContinuation).toBe(resumes ? deps.incomingAutoplayerContinuation : null);
  });

  it("releases the keyboard while the Worker's other registrations remain alive", () => {
    const h = controllerHarness();
    expect(h.runtime.installed()).not.toBeNull();
    h.runtime.stop();
    expect(h.uninstall).toHaveBeenCalledTimes(1);
    expect(h.runtime.installed()).toBeNull();
    expect(h.teardown).not.toHaveBeenCalled();
  });

  it("reports autosave failures and completes controller setup", () => {
    const h = controllerHarness(() => null, () => { throw new Error("save failed"); });
    expect(h.health.stats()[0]?.faults).toBe(1);
    expect(h.runtime.installed()).not.toBeNull();
    expect(h.manifest.autoplayers).toHaveLength(1);
    expect(h.drive()).toBeNull();
    h.runtime.stop();
    expect(h.uninstall).toHaveBeenCalledTimes(1);
  });

  it("attributes a throwing command getter and keeps it out of the game loop", () => {
    const h = controllerHarness(() => ({ get code() { throw new Error("getter failed"); } }));
    expect(h.drive()).toBeNull();
    expect(h.health.stats()[0]?.faults).toBe(1);
  });

  it("copies a command once, validates it and respects live prompts", () => {
    const getter = vi.fn(() => "hold");
    const h = controllerHarness(() => ({ get code() { return getter(); } }));
    expect(h.drive()).toEqual({ code: "hold" });
    expect(getter).toHaveBeenCalledTimes(1);
    h.snapshot.prompt = () => ({ kind: "confirm" });
    expect(h.drive()).toBeNull();
    expect(controllerHarness(() => ({ code: "walk", dir: 99 })).drive()).toBeNull();
  });

  it("replaces Worker controller candidates and removes them on teardown", () => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    let registration = ""; let teardown = "";
    const visit = (node: ts.Node): void => {
      if (ts.isExpressionStatement(node) && /^workerControllers\.(set|push)\(/.test(node.getText(source))) registration = node.getText(source);
      if (ts.isPropertyAssignment(node) && node.name.getText(source) === "onTeardown") teardown = node.initializer.getText(source);
      ts.forEachChild(node, visit);
    };
    visit(source);
    const start = mainSource.indexOf("const workerPlugins =");
    const end = mainSource.indexOf("/* What each Worker mod's policy", start);
    const deps = { activeModCode: () => ({ plugins: [] }), consentBinding: () => "bound", defaultModStore: () => ({ getConsent: () => ["input:controller", "input:intent"] }),
      api2Plugin: () => ({}), started: { hasKeyHandler: () => false }, capabilities: {}, settleWorkerHooks: vi.fn(), workerPanelRenderer: { teardown: vi.fn() },
      installedController: null, MOD_PERMISSION_TEXT: {}, context: {} };
    const emitted = ts.transpileModule(`${mainSource.slice(start, end)}
const add = (loaded) => { ${registration} }; const remove = (loaded) => (${teardown})();
return { add, remove, candidates: controllerCandidates };`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const runtime = new Function(...Object.keys(deps), emitted)(...Object.values(deps)) as { add: (loaded: unknown) => void; remove: (loaded: unknown) => void; candidates: () => { entryUrl: string }[] };
    const loaded = { id: "probe", tier: { trust: "sideloaded" }, permissionBinding: "bound", entryUrl: "old" };
    runtime.add(loaded); runtime.add({ ...loaded, entryUrl: "new" });
    expect(runtime.candidates().map((candidate) => candidate.entryUrl)).toEqual(["new"]);
    runtime.remove(loaded);
    expect(runtime.candidates()).toEqual([]);
  });
});

describe("required consequence saves", () => {
  it("checks stored bytes when a writer can report success without writing", () => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const persist = source.statements.find((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) && statement.name?.text === "persistSave")!;
    let stored = "earlier-save";
    const deps = { sessionTaint: () => false, suppressSave: false, birthPending: false, attachedSlot: () => "slot",
      saveCatalog: () => ({}), modSaveGuard: { canOverwrite: () => true }, captureModList: () => ({}), game: {},
      defaultModStore: () => ({}), saveModMetadata: {}, allowModSetOverwrite: true, saveGame: () => ({}), retainMissingModList: () => ({}),
      bytesToB64: () => "marked-save", encodeSavedGame: () => new Uint8Array(), SAVE_CODEC: {},
      writeSlot: () => true, metaFromState: () => ({}), readSlotSave: () => stored, ensureDurableStorage: vi.fn(), notifyBackupSinks: vi.fn() };
    const emitted = ts.transpileModule(`${persist.getText(source)}\nreturn persistSave;`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const save = new Function(...Object.keys(deps), emitted)(...Object.values(deps)) as (deliberate: boolean, required: boolean) => boolean;
    expect(save(false, true)).toBe(false);
    stored = "marked-save";
    expect(save(false, true)).toBe(true);
  });

  it.each(["tainted", "suppressed", "birth", "detached"])("refuses a required write when the session is %s", (blocked) => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const persist = source.statements.find((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) && statement.name?.text === "persistSave")!;
    const deps = { sessionTaint: () => blocked === "tainted", suppressSave: blocked === "suppressed", birthPending: blocked === "birth", attachedSlot: () => null };
    const emitted = ts.transpileModule(`${persist.getText(source)}\nreturn persistSave;`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const save = new Function(...Object.keys(deps), emitted)(...Object.values(deps)) as (deliberate: boolean, required: boolean) => boolean;
    expect(save(false, false)).toBe(true);
    expect(save(false, true)).toBe(false);
  });
});

describe("main boot order", () => {
  it("removes a faulted mod's preference declaration before reporting the fault", () => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const switched = source.statements.find((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) && statement.name?.text === "modSwitchedOff");
    expect(switched?.body?.statements[0]?.getText(source)).toBe("removeApi2PrefErrors(off.id);");
  });

  it("waits for Worker declarations before loading graphics and preference resources", async () => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const statements = source.statements.filter((statement) => ts.isVariableStatement(statement) && statement.declarationList.declarations.some((declaration) =>
      ts.isIdentifier(declaration.name) && ["finishWorkerPolicies", "workerPoliciesReady"].includes(declaration.name.text)));
    const loaders = source.statements.filter((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) &&
      ["applyTileMode", "applyModResources"].includes(statement.name?.text ?? ""));
    expect(statements).toHaveLength(2);
    expect(loaders).toHaveLength(2);
    for (const loader of loaders) expect(loader.body!.statements[0]!.getText(source)).toBe("await workerPoliciesReady;");
    expect(mainSource.indexOf("finishWorkerPolicies();")).toBeGreaterThan(mainSource.indexOf("const started: StartedModWorker = startModWorker"));
    const seen: string[] = [];
    const slice = [...statements.map((statement) => statement.getText(source)),
      ...loaders.map((loader) => `async function ${loader.name!.text}() { ${loader.body!.statements[0]!.getText(source)} seen("${loader.name!.text}"); }`),
      "const pending = Promise.all([applyTileMode(), applyModResources()]); return { finish: finishWorkerPolicies, pending };"].join("\n");
    const emitted = ts.transpileModule(slice, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    const { finish, pending } = new Function("seen", emitted)((name: string) => seen.push(name)) as { finish: () => void; pending: Promise<unknown> };
    expect(seen).toEqual([]);
    finish();
    await pending;
    expect(seen).toEqual(["applyTileMode", "applyModResources"]);
  });

  it.each([["process", "worker"], ["worker", "process"]])("installs mixed-runtime registrations in %s then %s order", (first, second) => {
    const stores = new StoreBehaviourRegistry();
    const tvals = new TvalRegistry();
    const fillers: string[] = [];
    const plugin: ModPlugin = { api: 1, register: (host) => {
      host.stores.setDiscountRoll(() => 10);
      host.tval.valueAdjust.set(10, () => 10);
    } };
    const code = { plugins: [{ id: "process", plugin, manifest: { capabilities: [] }, data: {} }] };
    const registrations: Api2PolicyRegistrations = {
      discountRoll: () => 20, tileFiller: () => undefined,
      valueFloor: { kind: "valueFloor", tvals: [10], appliesTo: "egoOrPositiveToA", comparison: "cheapestPlainSameTvalWithStrictlyGreaterAc", price: "objectValueReal" },
    };
    const deps: Record<string, unknown> = {
      workerPlugins: new Map([["worker", { start: () => undefined }]]),
      workerRegistrations: new Map([["worker", registrations]]),
      enabledModIds: () => [first, second], activeModCode: () => code,
      displayControl: { onKey: () => () => undefined },
      api2PluginRegistrations: () => ({ tileFiller: () => undefined }), installApi2PolicyRegistrations,
      state: { storeBehaviour: stores }, tileRegistry: { forOwner: (id: string) => ({ register: () => { fillers.push(id); } }) },
      modHealth: () => ({ isOff: () => false, run: (_id: string, _site: string, f: () => unknown) => f() }),
      folderRuleFlags: new Map(), installedPluginIds: new Set(), CapabilitySet: { fromManifest: () => CapabilitySet.fromManifest({ id: "p", name: "p", version: "1", shape: "plugin" }) },
      createModRegistryHost: () => ({ stores: { setDiscountRoll: (handler: Parameters<StoreBehaviourRegistry["registerDiscountRoll"]>[0]) => stores.registerDiscountRoll(handler) }, tval: tvals }) as unknown as ModRegistryHost,
      effectRegistry: {}, booted: { registries: { rooms: {}, profiles: {} } }, registry: {},
      effectInfoRegistry: () => ({}), randartRegistry: () => ({}), tvalRegistry: () => tvals, runeRegistry: () => ({}),
      VocabularyRegistry: class {}, menuRegistry: { forOwner: () => ({}) }, modPluginContext: () => ({}),
      modOwnFiles: () => ({}), sessionFacts: {}, reportModFault: () => undefined, retireSharedValues: () => undefined,
      log: { error: () => undefined }, faultMessage: String,
    };
    const start = mainSource.indexOf("for (const worker of workerPlugins.values()) worker.start();");
    const end = mainSource.indexOf("game.resolveInitialStoreDiscounts();", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const emitted = ts.transpileModule(mainSource.slice(start, end), { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    new Function(...Object.keys(deps), emitted)(...Object.values(deps));
    expect(stores.discountRollHandler()?.({ rng: new Rng(42), cost: 100 })).toBe(second === "worker" ? 20 : 10);
    expect(tvals.valueAdjust.handlerFor(10)?.({ obj: { ego: null, toA: 0 }, baseValue: 20 } as TvalValueAdjustContext)).toBe(second === "worker" ? 20 : 10);
    expect(fillers).toEqual([first, second]);
  });

  it("does not paint the map at module scope (#249)", () => {
    /* There used to be a bare top-level `render()` here, and this file's other
     * test was built around it. What it actually drew was the map of whichever
     * character boot had loaded - measured on the shipped Windows build,
     * 2026-08-13, a generated town was on screen from 6.9s to 12.7s after launch,
     * over startup work that had not finished and a character nobody had chosen.
     *
     * The loading screen replaced it. This asserts the replacement did not get
     * quietly undone, which is the only way the town comes back. */
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const topLevelRender = source.statements.find(
      (statement) =>
        ts.isExpressionStatement(statement) &&
        ts.isCallExpression(statement.expression) &&
        ts.isIdentifier(statement.expression.expression) &&
        statement.expression.expression.text === "render",
    );
    expect(topLevelRender, "main.ts paints the map at module scope again").toBeUndefined();
    /* And what stands in its place. */
    expect(mainSource).toMatch(/const stopLoading = startLoading\(term, \{/u);
  });

  it("takes the loading screen down at the menu stack's one entry (#251)", () => {
    /* The loading screen repaints the whole terminal every 90ms. Whoever stops
     * it therefore decides whether the NEXT screen is visible at all, and for
     * one release that decision sat inside maybeTitle - which has four returns
     * and reached the stop on one of them. (N)ew game takes one of the other
     * three: birth ran, took keys, and was erased eleven times a second, so no
     * character could be created on the shipped build.
     *
     * What is pinned here is the SHAPE that made it impossible, not the fix's
     * text: the stop is an unconditional statement of bootMenus itself - one
     * entry, no branch to hide behind - and it is not back inside maybeTitle,
     * where a fourth exit could be added tomorrow and inherit the same bug. */
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const decl = (name: string): ts.FunctionDeclaration | undefined =>
      source.statements.find(
        (statement): statement is ts.FunctionDeclaration =>
          ts.isFunctionDeclaration(statement) && statement.name?.text === name,
      );

    const bootMenus = decl("bootMenus");
    expect(bootMenus?.body, "main.ts no longer declares bootMenus()").toBeDefined();
    const body = bootMenus!.body!.statements;

    /* A DIRECT child of the function body: nested in an `if`, a `try` or the
     * loop, it is conditional again and this test has to fail. */
    const stopAt = body.findIndex(
      (statement) =>
        ts.isExpressionStatement(statement) &&
        ts.isCallExpression(statement.expression) &&
        ts.isIdentifier(statement.expression.expression) &&
        statement.expression.expression.text === "stopLoading",
    );
    expect(stopAt, "bootMenus() does not stop the loading screen unconditionally").toBeGreaterThan(
      -1,
    );

    /* And before the menu loop, because a screen painted inside it is exactly
     * what the animation was erasing. */
    const loopAt = body.findIndex((statement) => ts.isForStatement(statement));
    expect(loopAt, "bootMenus() no longer runs its menu loop").toBeGreaterThan(-1);
    expect(stopAt).toBeLessThan(loopAt);

    const maybeTitle = decl("maybeTitle");
    expect(maybeTitle, "main.ts no longer declares maybeTitle()").toBeDefined();
    let inMaybeTitle = false;
    const visit = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === "stopLoading"
      ) {
        inMaybeTitle = true;
      }
      ts.forEachChild(node, visit);
    };
    ts.forEachChild(maybeTitle!, visit);
    expect(inMaybeTitle, "the stop is back behind one of maybeTitle's exits").toBe(false);
  });

  it("initializes both display sinks before anything that will read them", async () => {
    const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
    const render = source.statements.find(
      (statement): statement is ts.FunctionDeclaration =>
        ts.isFunctionDeclaration(statement) && statement.name?.text === "render",
    );
    expect(render).toBeDefined();

    /* WHAT render() ACTUALLY READS moved (#253). It used to hold the front-end
     * slot and build a sink from it on every frame; it now reads the two sinks
     * directly, because rebuilding them per frame discarded their "this mod
     * faulted, stop calling it" memory. So the reader this test follows is
     * `liveWorldSink` / `liveHudSink`, and the TDZ chain behind each is longer
     * by one link rather than different in kind. */
    const readsIn = (fn: ts.Node, name: string): boolean => {
      let found = false;
      const visit = (node: ts.Node): void => {
        if (ts.isIdentifier(node) && node.text === name) found = true;
        ts.forEachChild(node, visit);
      };
      ts.forEachChild(fn, visit);
      return found;
    };
    expect(readsIn(render!, "liveWorldSink")).toBe(true);
    expect(readsIn(render!, "liveHudSink")).toBe(true);

    const declOf = (name: string): ts.Statement | undefined =>
      source.statements.find((statement) =>
        ts.isVariableStatement(statement) && statement.declarationList.declarations.some(
          (declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === name,
        ),
      );
    const initialized = (name: string): ts.Statement | undefined =>
      source.statements.find((statement) =>
        ts.isVariableStatement(statement) && statement.declarationList.declarations.some(
          (declaration) =>
            ts.isIdentifier(declaration.name) &&
            declaration.name.text === name &&
            declaration.initializer !== undefined &&
            /* The slots used to be `null` and this test pinned that literal.
             * They are now candidate zero - core's own renderer and core's own
             * terminal, each selected through the same install the mod boot uses
             * (#140, #253) - so what matters is that they are initialized to
             * SOMETHING, and specifically not back to null. */
            declaration.initializer.kind !== ts.SyntaxKind.NullKeyword,
        ),
      );

    /* Nothing here initializes to a literal: each link initializes FROM another
     * module-level binding, which is a real temporal-dead-zone edge the old
     * `= null` had no way to hit. Both chains come into the slice, and the
     * evaluation below is what proves the order holds. */
    const chain = [
      "coreWorldSink",
      "coreHudSink",
      "coreFrontendSlot",
      "coreHudSlot",
      "installedFrontend",
      "installedHud",
    ].map(declOf);
    const sinks = ["liveWorldSink", "liveHudSink"].map(initialized);

    expect(sinks.every((statement) => statement !== undefined)).toBe(true);
    expect(chain.every((statement) => statement !== undefined)).toBe(true);
    for (const link of chain) {
      for (const sink of sinks) {
        expect(link!.getStart(source)).toBeLessThan(sink!.getStart(source));
      }
    }

    /*
     * This is deliberately an ES-module evaluation, not a call to a helper.
     * Keep the statements in their exact source order, and append the read that
     * used to be a top-level `render()` in main.ts itself. If the slot is moved
     * above the candidate it is built from, importing this module throws the same
     * temporal-dead-zone ReferenceError the shipped module would.
     *
     * The anchor moved because the reader did (#249): boot no longer paints the
     * map, so there is no top-level render() to sit below the slot. The TDZ edge
     * between the slot and the chain it is built from is unchanged and still
     * live, and the reader is written here so a re-added boot render inherits a
     * test that was already about it.
     *
     * The stubs stand in for what the slice CALLS, never for what it ORDERS:
     * every declaration whose position this test is about comes from main.ts's
     * own text, so a reordering there reaches here.
     */
    const bootSlice = [...chain.map((statement) => statement!), ...sinks.map((s) => s!)]
      .sort((a, b) => a.getStart(source) - b.getStart(source))
      .map((statement) => statement.getText(source))
      .concat("render();")
      .join("\n");
    const stubs = [
      "type InstalledFrontend = unknown;",
      "type InstalledHud = unknown;",
      "const term = {};",
      "const glyphWorldFrameSink = (s: unknown): unknown => s;",
      "const glyphHudSectionSink = (s: unknown): unknown => s;",
      "const coreOnlyFrontend = (s: unknown): unknown => s;",
      "const coreOnlyHud = (s: unknown): unknown => s;",
      "const frontendWorldFrameSink = (s: unknown, _r: unknown): unknown => s;",
      "const hudFrameSink = (s: unknown, _r: unknown): unknown => s;",
      "const reportDisplayFault = (): void => undefined;",
    ].join("\n");
    const emitted = ts.transpileModule(
      `${stubs}\nfunction render(): unknown { return [liveWorldSink, liveHudSink]; }\n${bootSlice}`,
      { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext } },
    ).outputText;
    const moduleUrl = `data:text/javascript;base64,${Buffer.from(emitted).toString("base64")}`;
    await expect(import(moduleUrl)).resolves.toBeDefined();
  });

  /**
   * Core drops a mod's unresolvable shop line and records it; THIS is where the
   * record becomes something a player can read.
   *
   * Without this line the fix is a green-and-dead seam of exactly the kind this
   * repository has shipped three times (#245, #246, #247): `StoreRegistry.refused`
   * would be correct, tested, and read by nobody, and the observable behaviour
   * would be a shop quietly one line short with no explanation anywhere - which
   * is worse than the crash it replaced, because at least the crash said
   * something. main.ts boots a game on import and cannot be imported here, so the
   * call is asserted on its source with comments stripped: a citation must not be
   * able to satisfy a claim about code.
   */
  it("reports every dropped store stock line as a mod fault", () => {
    const noComments = mainSource
      .replace(/\/\*[\s\S]*?\*\//gu, "")
      .replace(/\/\/[^\n]*/gu, "");
    const at = noComments.search(/stores\?\.refused/u);
    expect(at, "main.ts never reads StoreRegistry.refused").toBeGreaterThan(-1);
    expect(noComments.slice(at, at + 200)).toMatch(/reportModFault\(/u);
  });
  /**
   * And every OTHER registry that refuses, for the same reason.
   *
   * Named one registry at a time on purpose. A test that only asserted "some
   * `.refused` is read" would go green the moment the store's line existed and
   * would never notice the next binder's list being collected and dropped on
   * the floor - the same green-and-dead seam, one level out. Each name here is a
   * registry that HAS a `refused` list; adding one to a third binder without
   * adding it here is what this is meant to catch.
   */
  it.each([["stores"], ["objects"]])(
    "reports the %s registry's refusals as mod faults",
    (registry) => {
      const noComments = mainSource
        .replace(/\/\*[\s\S]*?\*\//gu, "")
        .replace(/\/\/[^\n]*/gu, "");
      const at = noComments.search(new RegExp(`${registry}\\?\\.refused`, "u"));
      expect(at, `main.ts never reads the ${registry} registry's refusals`).toBeGreaterThan(-1);
      expect(noComments.slice(at, at + 300)).toMatch(/reportModFault\(/u);
    },
  );

  /**
   * The quarantine store had a complete, tested save half and no reader for a
   * whole release - exactly the green-and-dead seam the three tests above exist
   * for, and the reason issue #76 was filed. Three lines make it observable, and
   * every one of them is in this file, which cannot be imported here because it
   * boots a game on import. So they are asserted on the source with comments
   * stripped: a citation must not be able to satisfy a claim about code.
   */
  const stripped = (): string =>
    mainSource.replace(/\/\*[\s\S]*?\*\//gu, "").replace(/\/\/[^\n]*/gu, "");

  it("says so on the load that quarantines something (#76)", () => {
    const src = stripped();
    const at = src.search(/loaded\.quarantined/u);
    expect(at, "main.ts never reads StartedGame.quarantined").toBeGreaterThan(-1);
    expect(src.slice(at, at + 400)).toMatch(/describeQuarantine\(/u);
    /* Folded into the load note rather than replacing it, so a migration note
     * and a quarantine note on the same load do not silently cancel out. */
    expect(src.slice(at, at + 400)).toMatch(/loadedNote/u);
  });

  it("gives the mod manager the live orphan store, so the stash view has one (#76)", () => {
    /* Either signature is fine - the live `() => game.orphans` is what the
    // stash reads, and the setStore callback (when present) is what
    // viewOrphanStash writes through. */
    expect(stripped()).toMatch(
      /orphans:\s*orphanViewDeps\(\(\)\s*=>\s*game\.orphans(?:,\s*\w+)?\)/u,
    );
  });

  it("asks the one-time keep/purge question from the boot chain (#76)", () => {
    const src = stripped();
    /* In the chain, not merely declared: a declared-and-uncalled prompt is the
     * same dead seam one layer up. */
    expect(src).toMatch(/\.then\(offerOrphanChoice\)/u);
    const at = src.search(/async function offerOrphanChoice/u);
    expect(at, "main.ts never declares offerOrphanChoice").toBeGreaterThan(-1);
    const body = src.slice(at, at + 1200);
    expect(body).toMatch(/orphanPromptDue\(/u);
    expect(body).toMatch(/purgeOrphans\(\)/u);
    expect(body).toMatch(/orphansAcknowledged = true/u);
  });

  it("gives the home its own door into the real stash view, gated on FEAT.HOME (#76)", () => {
    /* Follow-up to the two tests above: until this landed the stash view was
     * reachable only from Mods. enterStoreModal's deps object is the only
     * place a second door could be wired, and the same green-and-dead risk
     * applies here - a `viewStash` field that exists but is not actually the
     * real screen, or is not gated on the home, would pass a shallower check. */
    const src = stripped();
    const at = src.search(/async function enterStoreModal/u);
    expect(at, "main.ts no longer declares enterStoreModal").toBeGreaterThan(-1);
    const body = src.slice(at, at + 6000);
    const viewStashAt = body.search(/viewStash:/u);
    expect(viewStashAt, "enterStoreModal never wires viewStash").toBeGreaterThan(-1);
    // The gate reads as `...(store.feat === FEAT.HOME ? { viewStash: {...} } : {})`,
    // so the condition sits BEFORE the key itself; widen the window to cover it.
    const clause = body.slice(Math.max(0, viewStashAt - 200), viewStashAt + 500);
    // Only offered in the home - an ordinary shop never gets the field at all.
    expect(clause).toMatch(/store\.feat === FEAT\.HOME/u);
    // hasItems reads the same live stash the Mods row reads, not a stub.
    expect(clause).toMatch(
      /stashOf\(orphanViewDeps\(\(\)\s*=>\s*game\.orphans,\s*applyOrphanStore\)\)\.total > 0/u,
    );
    // open() is the actual stash view, not a placeholder screen.
    expect(clause).toMatch(
      /viewOrphanStash\(term,\s*orphanViewDeps\(\(\)\s*=>\s*game\.orphans,\s*applyOrphanStore\)\)/u,
    );
  });
});

import { NOSCORE, markNoscore } from "@rpgm-tools/neo-angband-core";
import { recordCapabilityUse } from "./mod-controller-record";

function spawnSharedWriterHarness() {
  const source = ts.createSourceFile("main.ts", mainSource, ts.ScriptTarget.Latest, true);
  const writer = source.statements.find((statement): statement is ts.FunctionDeclaration => ts.isFunctionDeclaration(statement) && statement.name?.text === "saveSpawnSharedUse")!;
  const state = { actor: { player: { noscore: 0 } }, turn: 12, chunk: { depth: 3 } };
  const manifest = coreOnlyManifest();
  const loaded = { id: "probe", permissionBinding: "binding", manifest: { version: "1.0.0" }, contentDigest: "digest" };
  const persistSave = vi.fn(() => true);
  const deps = { state, game: { manifest }, suppressSave: false, birthPending: false, dead: false,
    attachedSlot: () => "character-slot", sessionTaint: () => null, activeModCode: () => ({ plugins: [], workers: [loaded] }),
    consentBinding: () => "binding", modHolds: () => true, NOSCORE, markNoscore, recordCapabilityUse, persistSave };
  const compile = () => {
    const emitted = ts.transpileModule(`${writer.getText(source)}\nreturn saveSpawnSharedUse;`, { compilerOptions: { target: ts.ScriptTarget.ESNext } }).outputText;
    return new Function(...Object.keys(deps), emitted)(...Object.values(deps)) as (id: string, capability: "debug:spawn" | "shared:publish") => boolean;
  };
  return { state, manifest, loaded, persistSave, deps, compile };
}

it.each(["debug:spawn", "shared:publish"] as const)("records %s for a Worker before the durable writer runs", (capability) => {
  const p = spawnSharedWriterHarness();
  p.persistSave.mockImplementation(() => {
    expect(p.manifest.capabilityUse?.entries[0]).toMatchObject({ id: "probe", installation: "binding", digest: "digest", capability,
      consequence: capability === "debug:spawn" ? "spawn" : "shared-write", activation: { turn: 12, depth: 3 } });
    expect(p.manifest.modNoscore).toBe(capability === "debug:spawn");
    expect((p.state.actor.player.noscore & NOSCORE.DEBUG) !== 0).toBe(capability === "debug:spawn");
    return true;
  });
  expect(p.compile()("probe", capability)).toBe(true);
  expect(p.persistSave).toHaveBeenCalledWith(false, true);
});

it("refuses missing Workers, stale identity, detached saves, and a failing durable writer", () => {
  const p = spawnSharedWriterHarness();
  expect(p.compile()("victim", "debug:spawn")).toBe(false);
  p.loaded.permissionBinding = "stale";
  expect(p.compile()("probe", "debug:spawn")).toBe(false);
  p.loaded.permissionBinding = "binding";
  p.deps.suppressSave = true;
  expect(p.compile()("probe", "debug:spawn")).toBe(false);
  expect(p.manifest.capabilityUse).toBeUndefined();
  expect(p.state.actor.player.noscore).toBe(0);
  expect(p.persistSave).not.toHaveBeenCalled();
  p.deps.suppressSave = false;
  p.persistSave.mockReturnValue(false);
  expect(p.compile()("probe", "debug:spawn")).toBe(false);
});
