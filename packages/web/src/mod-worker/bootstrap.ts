/**
 * The Worker side of the broker: a thin proxy that hands a Worker mod the mod
 * API, version 2, and turns each call into one message (protocol.ts).
 *
 * The mod's default export is the same `Api2ModDefinition` an in-process mod
 * exports. What differs is what the Worker can hold: every call answers
 * asynchronously, every value crosses as a copy, panels are drawn by the host,
 * and a hook that has to answer inside a turn is declared as a policy table.
 */

import type { Api2ModDefinition, Api2StoreNegotiation, ModApi2 } from "@rpgm-tools/neo-angband-mod-sdk";
import type { HostToModWorker, ModWorkerToHost, WorkerDefinitionSummary, WorkerJson, WorkerMeta } from "./protocol";

/** The end of the host channel the bootstrap talks through: a MessagePort, or a Worker's own scope. */
export interface WorkerScope {
  onmessage: ((event: MessageEvent<HostToModWorker>) => void) | null;
  postMessage(message: ModWorkerToHost): void;
}

/**
 * Install the bootstrap on `scope`.
 *
 * The isolated runtime (isolation.ts) ships this function to its sandboxed
 * Worker as source text, so the function refers to nothing outside its own
 * body and its parameters: no imported value, no module-level helper, and no
 * `import()` of its own. `importEntry` is the one way in for the mod's code,
 * and the protocol version arrives as an argument for the same reason. Type
 * imports are erased and cost nothing.
 */
export function installModWorkerBootstrap(
  scope: WorkerScope,
  protocolVersion: string,
  importEntry: (hostEntryUrl: string) => Promise<unknown>,
  wording: { readonly unsupported: string; readonly denied: string } = { unsupported: "", denied: "" },
): void {
  type Pending = { readonly epoch: number; resolve(value: unknown): void; reject(reason: Error): void };
  type Listener = (payload: unknown) => void;
  type BackupFile = { readonly id: string; readonly name: string; readonly size: number };
  const NOTIFY = ["birthOptionHighlight", "optionsChanged", "abilityGained", "monsterBecameVisible", "artifactIdentified"];
  let id: string | null = null;
  let epoch = 0;
  let meta: WorkerMeta | null = null;
  let definition: Api2ModDefinition | null = null;
  let storeNegotiation: Api2StoreNegotiation | undefined;
  let declared: Record<string, unknown> = {};
  let started = false;
  let mod: ModApi2 | null = null;
  let nextRequest = 0;
  let nextListener = 0;
  let nextCallback = 0;
  const pending = new Map<number, Pending>();
  const listeners = new Map<number, Listener>();
  const callbacks = new Map<number, (action: string, value?: string | boolean) => void>();
  const backupCallbacks = new Map<number, (file: BackupFile) => void>();

  const freeze = <T>(value: T): T => {
    if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
      Object.freeze(value);
      for (const child of Object.values(value as Record<string, unknown>)) freeze(child);
    }
    return value;
  };
  const messageOf = (err: unknown): string => (err instanceof Error ? err.message : String(err));
  const send = (message: Record<string, unknown>): void => {
    if (id === null) return;
    scope.postMessage({ ...message, protocolVersion, pluginId: id, epoch } as unknown as ModWorkerToHost);
  };
  const fault = (site: string, err: unknown): void => send({ type: "fault", site, message: messageOf(err) });
  /* Plain data only: functions and undefined members drop out here, as they
   * would through JSON, so a call never fails on the host's strict check. */
  const plain = (value: unknown): WorkerJson => (value === undefined ? null : JSON.parse(JSON.stringify(value)) as WorkerJson);
  const call = (method: string, args: readonly unknown[]): Promise<never> => {
    const list = [...args];
    while (list.length > 0 && list[list.length - 1] === undefined) list.pop();
    nextRequest += 1;
    const requestId = nextRequest;
    return new Promise((resolve, reject) => {
      try {
        const gameplay = method.startsWith("engine.") || method.startsWith("registry.");
        if (gameplay) validateGameplay(list);
        const message = { type: "call", requestId, method, args: list.map(plain), protocolVersion, pluginId: id, epoch };
        if (new TextEncoder().encode(JSON.stringify(message)).byteLength > 64 * 1024) {
          throw new Error("refused worker payload larger than 65536 bytes");
        }
        pending.set(requestId, { epoch, resolve: resolve as (value: unknown) => void, reject });
        send(message);
      } catch (err) {
        pending.delete(requestId);
        reject(err instanceof Error ? err : new Error(messageOf(err)));
      }
    });
  };
  const method = (path: string) => (...args: unknown[]): Promise<never> => call(path, args);
  const granted = (capability: string): boolean => {
    if (capability === "engine:access") return false;
    const list = meta?.granted ?? [];
    if (list.includes(capability)) return true;
    const state = /^state:([a-z0-9-]+)\.read$/u.exec(capability);
    if (state && state[1] !== "map-actual" && state[1] !== "monsters-actual" && list.includes("state:*.read")) return true;
    return capability.startsWith("network:") && list.includes("network:*");
  };

  const buildApi = (m: WorkerMeta, active: readonly string[]): ModApi2 => {
    const api = {
      registry: Object.fromEntries(["effect", "room", "profile", "blow", "glyph", "randart", "vocab", "menu"]
        .filter((domain) => m.granted.includes(`registry:${domain}`))
        .map((domain) => [domain, { declare: method(`registry.${domain}.declare`) }])),
      options: { set: method("options.set") },
      display: { filter: method("display.filter"), replace: presenter("display.replace") },
      keybindings: {
        keyset: method("keybindings.keyset"), list: method("keybindings.list"), commands: method("keybindings.commands"),
        set: method("keybindings.set"), remove: method("keybindings.remove"),
        capture: method("keybindings.capture"), cancelCapture: method("keybindings.cancelCapture"),
      },
      meta: {
        id: m.id,
        api: m.api,
        engine: m.engine,
        tier: m.tier,
        flags: m.flags,
        newCharacter: m.newCharacter,
        controllerArmed: m.controllerArmed === true,
        granted,
        log: (message: string): void => send({ type: "log", level: "info", message: String(message) }),
        settings: method("meta.settings"),
        setSetting: method("meta.setSetting"),
        mods: method("meta.mods"),
      },
      view: {
        options: method("view.options"),
        world: method("view.world"),
        character: method("view.character"),
        knowledge: method("view.knowledge"),
        messages: method("view.messages"),
        player: method("view.player"),
        monsters: method("view.monsters"),
        level: method("view.level"),
        look: method("view.look"),
        simulateLoadout: method("view.simulateLoadout"),
        catalogue: method("view.catalogue"),
        inspect: {
          simulateLoadout: method("view.inspect.simulateLoadout"),
          item: method("view.inspect.item"),
          itemRules: method("view.inspect.itemRules"),
          itemTester: method("view.inspect.itemTester"),
          bookForItem: method("view.inspect.bookForItem"),
          spell: method("view.inspect.spell"),
          monsterRecall: method("view.inspect.monsterRecall"),
          projectionPath: method("view.inspect.projectionPath"),
          blastArea: method("view.inspect.blastArea"),
          travelPath: method("view.inspect.travelPath"),
          compareLoadoutSlots: method("view.inspect.compareLoadoutSlots"),
          tileActions: method("view.inspect.tileActions"),
        },
        input: method("view.input"),
        isCurrent: method("view.isCurrent"),
      },
      act: {
        submit: method("act.submit"),
        answer: method("act.answer"),
        controller: {
          owns: method("act.controller.owns"),
          setStatus: method("act.controller.setStatus"),
          markNondeterministic: method("act.controller.markNondeterministic"),
          release: method("act.controller.release"),
        },
      },
      events: {
        on: async (name: string, listener: Listener): Promise<unknown> => {
          nextListener += 1;
          const listenerId = nextListener;
          listeners.set(listenerId, listener);
          const result = (await call("events.on", [name, listenerId])) as { ok: boolean };
          if (!result.ok) listeners.delete(listenerId);
          return result;
        },
        off: async (subscription: { readonly id: string }): Promise<unknown> => {
          listeners.delete(Number(subscription.id));
          return call("events.off", [{ id: subscription.id }]);
        },
      },
      hooks: { available: m.hooks, active },
      content: {
        boundRecords: method("content.boundRecords"),
        activations: method("content.activations"),
        activation: method("content.activation"),
        own: method("content.own"),
        colors: method("content.colors"),
        asset: method("content.asset"),
        records: method("content.records"),
        lookup: method("content.lookup"),
      },
      ui: {
        birth: { replace: presenter("ui.birth.replace") },
        menu: { replace: presenter("ui.menu.replace") },
        screen: { replace: presenter("ui.screen.replace") },
        management: { replace: presenter("ui.management.replace") },
        messages: { replace: method("ui.messages.replace") },
        sidebar: { replace: method("ui.sidebar.replace") },
        status: { replace: method("ui.status.replace") },
        region: { create: method("ui.region.create"), remove: method("ui.region.remove") },
        ...(m.granted.includes("ui:title") ? { title: {
          registerRow: (row: { id: string; label: string; run: () => void }) => {
            const callbackId = ++nextCallback;
            callbacks.set(callbackId, () => row.run());
            return call("ui.title.registerRow", [{ id: row.id, label: row.label, callbackId }]);
          },
          removeRow: method("ui.title.removeRow"),
          choose: method("ui.title.choose"),
        } } : {}),
        onKey: async (listener: Listener): Promise<unknown> => {
          const listenerId = ++nextListener;
          listeners.set(listenerId, listener);
          const result = await call("ui.onKey", [listenerId]) as { ok: boolean };
          if (!result.ok) listeners.delete(listenerId);
          return result;
        },
        offKey: (subscription: { readonly id: string }): Promise<unknown> => {
          listeners.delete(Number(subscription.id));
          return call("ui.offKey", [subscription]);
        },
        unmount: method("ui.unmount"),
        mount: (panel: unknown, onAction?: (action: string, value?: string | boolean) => void, onDismiss?: () => void): Promise<unknown> => {
          let callbackId = 0;
          if (typeof onAction === "function") {
            nextCallback += 1;
            callbackId = nextCallback;
            callbacks.set(callbackId, onAction);
          }
          let dismissId = 0;
          if (typeof onDismiss === "function") { dismissId = ++nextCallback; callbacks.set(dismissId, onDismiss); }
          return call("ui.mount", [panel, callbackId, dismissId]);
        },
        patch: method("ui.patch"),
        commands: { register: (id: string, verb: string, run: (args: { dir?: number }) => void, options?: { direction?: boolean; turn?: boolean; hostOperation?: string }) => {
          const callbackId = ++nextCallback;
          callbacks.set(callbackId, (_action: string, value?: string | boolean) => run(typeof value === "string" && /^[1-9]$/.test(value) ? { dir: Number(value) } : {}));
          return call("ui.commands.register", [id, verb, callbackId, options ? { ...(options.direction === true ? { direction: true } : {}), ...(options.turn === true ? { turn: true } : {}), ...(options.hostOperation === undefined ? {} : { hostOperation: options.hostOperation }) } : null]);
        } },
        gameMenu: { register: (action: string, label: string, run: () => void) => {
          const callbackId = ++nextCallback;
          callbacks.set(callbackId, run);
          return call("ui.gameMenu.register", [action, label, callbackId]);
        } },
        keys: { isBindableTriggerKey: method("ui.keys.isBindableTriggerKey"), bind: method("ui.keys.bind"), list: method("ui.keys.list"), remove: method("ui.keys.remove") },
      },
      store: {
        kv: { get: method("store.kv.get"), set: method("store.kv.set"), keys: method("store.kv.keys") },
        session: { get: method("store.session.get"), set: method("store.session.set"), keys: method("store.session.keys") },
        install: { get: method("store.install.get"), set: method("store.install.set") },
        prefs: { get: method("store.prefs.get"), set: method("store.prefs.set") },
        character: { get: method("store.character.get"), set: method("store.character.set") },
      },
      ...(m.granted.includes("state:map-actual.read") || m.granted.includes("state:monsters-actual.read") ? {
        truth: {
          level: method("truth.level"), monsters: method("truth.monsters"),
          race: method("truth.race"), storeKnowledge: method("truth.storeKnowledge"),
        },
      } : {}),
      ...(["profiles:manage", "session:control", "options:manage", "saves:manage", "mod:install", "mod:session", "mod:read", "debug:wizard"].some((cap) => m.granted.includes(cap)) ? {
        manage: {
          profiles: { list: method("manage.profiles.list"), create: method("manage.profiles.create"), switchTo: method("manage.profiles.switchTo"), rename: method("manage.profiles.rename") },
          session: { save: method("manage.session.save"), exitToTitle: method("manage.session.exitToTitle"), quit: method("manage.session.quit") },
          options: { get: method("manage.options.get"), set: method("manage.options.set") },
          saves: { list: method("manage.saves.list"), load: method("manage.saves.load"), rename: method("manage.saves.rename"), delete: method("manage.saves.delete") },
          mods: { snapshot: method("manage.mods.snapshot"), disable: method("manage.mods.disable"), setSettingValue: method("manage.mods.setSettingValue"), setSectionChoice: method("manage.mods.setSectionChoice"), setConflictOverride: method("manage.mods.setConflictOverride"), setThirdPartyConsent: method("manage.mods.setThirdPartyConsent") },
          ...contentManage(m),
        },
      } : {}),
      ...(m.granted.includes("debug:spawn") ? {
        debug: { spawnObject: method("debug.spawnObject"), spawnMonster: method("debug.spawnMonster") },
      } : {}),
      ...(m.granted.includes("shared:read") || m.granted.includes("shared:publish") ? {
        shared: { read: method("shared.read"), publish: method("shared.publish"), withdraw: method("shared.withdraw") },
      } : {}),
      ...(m.net ? {
        net: {
          request: method("net.request"),
          /* An opaque reference: the value stays with the host, which puts it
           * into the request after the request leaves this Worker. */
          credential: (name: string, prefix?: string) => Object.freeze({ credential: String(name), ...(prefix !== undefined ? { prefix: String(prefix) } : {}) }),
          credentials: {
            status: method("net.credentials.status"),
            set: method("net.credentials.set"),
            fromEnvironment: method("net.credentials.fromEnvironment"),
            remove: method("net.credentials.remove"),
          },
        },
      } : {}),
      ...(m.granted.includes("backup:folder") ? {
        backupFolder: {
          name: method("backupFolder.name"), choose: method("backupFolder.choose"), forget: method("backupFolder.forget"),
          write: method("backupFolder.write"), writeSaved: method("backupFolder.writeSaved"), list: method("backupFolder.list"),
          onSave: async (listener: (file: BackupFile) => void) => {
            const callbackId = ++nextCallback;
            backupCallbacks.set(callbackId, listener);
            const result = await call("backupFolder.onSave", [callbackId]) as { ok: boolean };
            if (!result.ok) backupCallbacks.delete(callbackId);
            return result;
          },
          off: async (subscription: { readonly id: string }) => {
            backupCallbacks.delete(Number(subscription.id));
            return call("backupFolder.off", [subscription]);
          },
        },
      } : {}),
    };
    return freeze(api) as unknown as ModApi2;
  };

  const summarize = (d: Api2ModDefinition, m: WorkerMeta): WorkerDefinitionSummary => {
    const context = freeze({ id: m.id, flags: { ...m.flags }, settings: { ...m.settings } });
    const hooks = (d.hooks?.(context) ?? {}) as Record<string, unknown>;
    declared = {};
    const misplaced: string[] = [];
    for (const [name, fn] of Object.entries(hooks)) {
      if (typeof fn !== "function") continue;
      if (NOTIFY.includes(name)) declared[name] = (fn as (...args: unknown[]) => unknown).bind(hooks);
      else misplaced.push(name);
    }
    const policies = d.policies?.(context);
    if (m.granted.includes("registry:store")) storeNegotiation = d.storeNegotiation?.(context);
    if (storeNegotiation && (typeof storeNegotiation.quote !== "function" ||
      (storeNegotiation.settled !== undefined && typeof storeNegotiation.settled !== "function"))) {
      throw new Error("its store negotiation policy must provide a quote function and an optional settled function");
    }
    return {
      api: d.api,
      notify: Object.keys(declared),
      misplaced,
      policies: policies === undefined ? null : plain(policies),
      ...(storeNegotiation ? { storeNegotiation: true } : {}),
      migrateBag: typeof d.migrateBag === "function",
      prefsVersion: d.prefs !== undefined && typeof d.prefs.version === "number" ? d.prefs.version : null,
      installVersion: d.install !== undefined && typeof d.install.version === "number" ? d.install.version : null,
      start: typeof d.start === "function",
      controller: typeof d.controller === "function",
      armed: d.armed?.(freeze({ ...context, armed: m.controllerArmed === true })) !== false,
      onKey: typeof d.onKey === "function",
      stop: typeof d.stop === "function",
    };
  };

  const boot = async (message: Extract<HostToModWorker, { type: "init" }>): Promise<void> => {
    if (id !== null || message.protocolVersion !== protocolVersion || message.meta.id !== message.pluginId) return;
    id = message.pluginId;
    epoch = message.epoch;
    meta = freeze(message.meta);
    try {
      const module = (await importEntry(message.entryUrl)) as { default?: unknown } | null;
      const candidate = module?.default;
      if (candidate === null || typeof candidate !== "object" || typeof (candidate as { api?: unknown }).api !== "string") {
        throw new Error("the Worker entry's default export is not an API 2 mod definition (an object with an \"api\" range)");
      }
      definition = candidate as Api2ModDefinition;
      if (definition.presentation !== undefined) throw new Error("Worker mods cannot declare presentation");
      if (definition.birth !== undefined || definition.engineHooks !== undefined || definition.engineTiles !== undefined) throw new Error(wording.unsupported);
      send({ type: "ready", summary: summarize(definition, meta) });
    } catch (err) {
      fault("boot", err);
    }
  };

  const answer = async (message: Extract<HostToModWorker, { type: "ask" }>): Promise<void> => {
    const reply = (body: Record<string, unknown>): void => {
      if (id === null) return;
      scope.postMessage({ type: "answer", protocolVersion, pluginId: id, epoch: message.epoch, askId: message.askId, ...body } as unknown as ModWorkerToHost);
    };
    try {
      const q = message.question;
      let value: unknown = null;
      if (q.kind === "migrateBag") {
        if (!definition?.migrateBag) throw new Error("this mod has no migrateBag");
        value = await definition.migrateBag(q.data as never, q.fromSchema);
      } else if (q.kind === "prefs.migrate") {
        if (!definition?.prefs) throw new Error("this mod declares no prefs migration");
        value = await definition.prefs.migrate(q.value as never, q.fromVersion);
      } else if (q.kind === "controller.key") {
        value = definition?.onKey?.(freeze(q.press) as unknown as Parameters<NonNullable<Api2ModDefinition["onKey"]>>[0]);
      } else if (q.kind === "controller") {
        if (!mod || !definition?.controller) throw new Error(wording.denied);
        await definition.controller(mod, freeze(q.input) as unknown as Parameters<NonNullable<Api2ModDefinition["controller"]>>[1]);
      } else if (q.kind === "install.migrate") {
        if (!definition?.install) throw new Error("this mod declares no install migration");
        value = await definition.install.migrate(q.value as never, q.fromVersion);
      } else if (q.kind === "store.quote" || q.kind === "store.settled") {
        if (!mod || !storeNegotiation) throw new Error(wording.denied);
        if (q.kind === "store.settled") {
          await storeNegotiation.settled?.(mod, freeze(q.result));
        } else {
          const decision: unknown = await storeNegotiation.quote(mod, freeze(q.quote));
          if (decision && typeof decision === "object" && !Array.isArray(decision)) {
            const fields = Reflect.ownKeys(decision);
            if (fields.length <= 2 && fields.every((key) => typeof key === "string")) {
              // JSON would otherwise drop undefined fields before the host can reject them.
              value = Object.fromEntries(fields.map((key) => {
                const field: unknown = Object.getOwnPropertyDescriptor(decision, key)?.value;
                return [key, typeof field === "string" || typeof field === "number" ? field : null];
              }));
            }
          }
        }
      } else if (q.kind === "presentation") {
        const handler = presenterCallbacks.get(q.callbackId);
        if (!handler) throw new Error("this presenter is no longer registered");
        value = await (q.phase === "describe" ? handler.describe : handler.select)?.(freeze(q.input), q.presentationId);
      }
      reply({ ok: true, value: plain(value) });
    } catch (err) {
      reply({ ok: false, error: messageOf(err) });
    }
  };

  scope.onmessage = (event): void => {
    const message = event.data;
    if (message === null || typeof message !== "object") return;
    if (message.type === "init") {
      void boot(message);
      return;
    }
    if (id === null || message.pluginId !== id) return;
    if (typeof message.epoch === "number" && message.epoch > epoch) {
      epoch = message.epoch;
      for (const [requestId, request] of pending) {
        if (request.epoch === epoch) continue;
        pending.delete(requestId);
        request.reject(new Error("the call was superseded by a new Worker epoch"));
      }
    }
    if (message.epoch !== epoch) return;
    switch (message.type) {
      case "reply": {
        const request = pending.get(message.requestId);
        if (!request || request.epoch !== message.epoch) return;
        pending.delete(message.requestId);
        if (message.ok) request.resolve(freeze(message.result));
        else request.reject(new Error(message.error));
        return;
      }
      case "event": {
        const listener = listeners.get(message.listenerId);
        if (!listener) return;
        try {
          listener(freeze(message.payload));
        } catch (err) {
          fault("event listener", err);
        }
        return;
      }
      case "ui.action": {
        const callback = callbacks.get(message.callbackId);
        if (!callback) return;
        try {
          callback(String(message.action), message.value);
        } catch (err) {
          fault("panel action", err);
        }
        return;
      }
      case "ui.dismissed": {
        const callback = callbacks.get(message.callbackId);
        callbacks.delete(message.callbackId);
        try { callback?.(""); }
        catch (error) { fault("panel dismissal", error); }
        return;
      }
      case "backup.save": {
        try { backupCallbacks.get(message.callbackId)?.(freeze(message.file)); }
        catch (error) { fault("backup save listener", error); }
        return;
      }
      case "ask":
        void answer(message);
        return;
      case "notify": {
        const hook = declared[message.hook];
        if (typeof hook !== "function") return;
        try {
          (hook as (...args: unknown[]) => unknown)(...message.args.map((arg) => freeze(arg)));
        } catch (err) {
          fault(`${message.hook} hook`, err);
        }
        return;
      }
      case "start": {
        if (started || definition === null || meta === null) return;
        started = true;
        const active = [...Object.keys(declared), ...message.policyHooks];
        try {
          mod = buildApi(meta, active);
          const api = mod;
          for (const row of definition.titleActions ?? []) void api.ui.title?.registerRow({ ...row, run: () => row.run() });
          for (const action of definition.actions ?? []) {
            void mod.ui.gameMenu.register(action.action, action.label, () => action.run(api));
          }
          const result = definition.start?.(mod);
          if (result && typeof (result as Promise<void>).then === "function") {
            (result as Promise<void>).then(undefined, (err: unknown) => fault("start()", err));
          }
        } catch (err) {
          fault("start()", err);
        }
        return;
      }
      case "teardown": {
        const stopping = definition;
        definition = null;
        listeners.clear();
        callbacks.clear();
        backupCallbacks.clear();
        presenterCallbacks.clear();
        for (const request of pending.values()) request.reject(new Error("the mod was stopped"));
        pending.clear();
        try {
          stopping?.stop?.();
        } catch (err) {
          fault("stop()", err);
        }
        return;
      }
      default:
        return;
    }
  };

  function contentManage(m: WorkerMeta): Record<string, unknown> {
    const content: Record<string, unknown> = {};
    const source = (value: unknown) => value instanceof Uint8Array ? { archive: [...value] } : value;
    if (m.granted.includes("mod:install")) {
      content.planInstall = (value: unknown) => call("manage.content.planInstall", [source(value)]);
      content.applyInstall = method("manage.content.applyInstall");
    }
    if (m.granted.includes("mod:session")) {
      content.planSession = (value: unknown) => call("manage.content.planSession", [source(value)]);
      content.applySession = method("manage.content.applySession");
    }
    const wizard = Object.fromEntries([
      "sandboxed", "attached", "sandbox", "catalogue", "where", "spawnItem", "spawnCreature", "spawnArtifact",
      "goToDepth", "grantExperience", "setExperience", "setGold", "setStat", "maxOut", "heal", "rerollLife",
      "acquire", "summonRandom", "banish", "killVisible", "teleport", "mapLevel", "lightLevel", "findCreatures", "learnItems", "learnCreatures",
    ].map((name) => [name, method(`manage.wizard.${name}`)]));
    return {
      ...(Object.keys(content).length ? { content } : {}),
      ...(m.granted.includes("mod:read") ? { readMod: method("manage.readMod") } : {}),
      ...(m.granted.includes("debug:wizard") ? { wizard: async () => {
        const result = await call("manage.wizard", []) as unknown as { ok: boolean };
        return result.ok ? { ok: true, value: freeze(wizard) } : result;
      } } : {}),
    };
  }

  // The shipped bootstrap keeps its helpers inside this function's source.
  type PresenterCallback = (input: unknown, presentationId: string) => unknown;
  const presenterCallbacks = new Map<number, { describe: PresenterCallback; select?: PresenterCallback }>();
  function presenter(path: string) {
    let previous: number | undefined;
    return async (describe: PresenterCallback | null, select?: PresenterCallback): Promise<unknown> => {
      if (describe !== null && typeof describe !== "function") throw new Error("a presenter needs a local description callback or null");
      const callbackId = describe === null ? null : ++nextCallback;
      if (callbackId !== null && describe !== null) presenterCallbacks.set(callbackId, { describe, ...(select ? { select } : {}) });
      try {
        const result = await call(path, [callbackId]) as { ok: boolean };
        if (result.ok) {
          if (previous !== undefined) presenterCallbacks.delete(previous);
          previous = callbackId ?? undefined;
        } else if (callbackId !== null) presenterCallbacks.delete(callbackId);
        return result;
      } catch (error) {
        if (callbackId !== null) presenterCallbacks.delete(callbackId);
        throw error;
      }
    };
  }

  function validateGameplay(value: unknown): void {
    const ancestors = new Set<object>();
    let nodes = 0;
    const visit = (item: unknown, depth: number): void => {
      if (++nodes > 4096 || depth > 12) throw new Error("Gameplay data exceeds its structural limits.");
      if (item === null || typeof item === "boolean" || typeof item === "string" || typeof item === "number" && Number.isFinite(item)) return;
      if (!item || typeof item !== "object") throw new Error("Gameplay accepts only JSON data.");
      const array = Array.isArray(item);
      const proto: unknown = Object.getPrototypeOf(item);
      if (proto !== (array ? Array.prototype : Object.prototype) && !(proto === null && !array) || ancestors.has(item)) throw new Error("Gameplay accepts only acyclic plain data.");
      ancestors.add(item);
      const keys = Reflect.ownKeys(item);
      if (array && keys.length !== item.length + 1) throw new Error("Gameplay arrays must be dense.");
      for (const key of keys) {
        if (array && key === "length") continue;
        if (typeof key !== "string" || ["__proto__", "prototype", "constructor"].includes(key)) throw new Error("Gameplay rejects prototype keys.");
        const descriptor = Object.getOwnPropertyDescriptor(item, key)!;
        if (!descriptor.enumerable || !("value" in descriptor)) throw new Error("Gameplay rejects accessors.");
        visit(descriptor.value, depth + 1);
      }
      ancestors.delete(item);
    };
    visit(value, 0);
  }
}
