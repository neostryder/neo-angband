// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { panelDescription, panelPatch } from "./panel-schema";
import { createModWorkerPanelRenderer, createModWorkerTextRenderer } from "./panels";
import { installPanelKeyboardOwner, resetModPanels, setModHostDialogOpen, suspendModPanels } from "../panel-runtime";
import { dispatchUiInput, setDomKeyboardOwner } from "../input-door";
import { CapabilitySet } from "@rpgm-tools/neo-angband-mod-sdk";
import { api2Plugin } from "../mod-api2-shim";
import { createApi2Host, disposeApi2Host, serveSimpleWorkerCall } from "../mod-api2-host";
import { modPluginContext } from "../mod-context";
import { boundedPayloadBytes, cloneWorkerJson, payloadBytes } from "./clone";
import type { WorkerJson } from "./protocol";
import type { ModDisplay } from "../mod-plugin";

afterEach(() => { setModHostDialogOpen(false); resetModPanels(); });

function textDisplay(): ModDisplay {
  const pixels = { x: 0, y: 0, width: 100, height: 20 };
  return { snapshot: () => ({ mode: "play", surface: { x: 0, y: 0, width: 800, height: 480 },
    grid: { cols: 80, rows: 24, cellWidth: 10, cellHeight: 20 },
    regions: { messages: { pixels }, sidebar: { pixels }, status: { pixels } } }),
  } as unknown as ModDisplay;
}

describe("API-2 declarative panel schema", () => {
  it.each(["messages", "sidebar", "status"] as const)("draws Worker %s text and fixed tokens without interpreting markup", async (name) => {
    let held = true;
    const display = textDisplay();
    const api = createApi2Host({ ...modPluginContext("text-probe", {}), display }, { execution: "worker", grants: { has: (capability) => held && capability === `ui:${name}.replace` } });
    const call = (value: unknown, current = true) => serveSimpleWorkerCall(api, `ui.${name}.replace`, [value as WorkerJson], () => current);
    expect(await call([{ text: "<img src=x onerror=alert(1)>", style: "warning" }])).toEqual({ ok: true, value: null });
    const root = document.querySelector<HTMLElement>('[role="region"]')!;
    expect(root.textContent).toBe("<img src=x onerror=alert(1)>");
    expect(root.querySelector("img")).toBeNull();
    expect(root.firstElementChild!.getAttribute("style")).toContain("rgb(255, 255, 0)");
    const before = root.innerHTML;
    for (const bad of [[{ text: "x", style: "url(https://evil.test)" }], [{ text: "x".repeat(4097) }], [{ text: "x", layer: "system" }]]) {
      expect(await call(bad)).toMatchObject({ ok: false });
      expect(root.innerHTML).toBe(before);
    }
    held = false;
    expect(await call([{ text: "revoked" }])).toMatchObject({ reason: "not-granted" });
    held = true;
    expect(await call([{ text: "stale" }], false)).toMatchObject({ reason: "unavailable" });
    expect(root.innerHTML).toBe(before);
    const restore = suspendModPanels();
    expect(root.hidden).toBe(true);
    expect(root.inert).toBe(true);
    expect(await call([{ text: "cover consent" }])).toMatchObject({ ok: false });
    restore();
    expect(root.hidden).toBe(false);
    setModHostDialogOpen(true);
    expect(root.hidden).toBe(true);
    setModHostDialogOpen(false);
    disposeApi2Host(api);
    expect(root.isConnected).toBe(false);
  });

  it("bounds owned grid rectangles and rejects live objects before drawing", () => {
    const renderer = createModWorkerTextRenderer(textDisplay(), () => true);
    const region = { id: "owned", rect: { col: 2, row: 2, cols: 10, rows: 2 }, lines: [{ text: "owned" }] };
    renderer.create(region);
    const root = document.querySelector<HTMLElement>('[role="region"]')!;
    const before = root.outerHTML;
    for (const bad of [{ ...region, id: "victim:owned" }, { ...region, layer: "system" }, { ...region, rect: { col: 79, row: 0, cols: 10, rows: 2 } }, { ...region, lines: [{ text: "x", style: "position:fixed" }] }]) {
      expect(() => renderer.create(bad as WorkerJson)).toThrow();
      expect(root.outerHTML).toBe(before);
    }
    const shadow = document.createElement("div").attachShadow({ mode: "open" });
    const channel = new MessageChannel();
    for (const value of [document.createElement("div"), shadow, () => {}, channel.port1, new (class OffscreenCanvas {})()]) {
      expect(() => cloneWorkerJson({ value })).toThrow();
      expect(() => renderer.create({ ...region, lines: [{ text: value }] } as unknown as WorkerJson)).toThrow();
    }
    channel.port1.close();
    channel.port2.close();
    for (let index = 1; index < 8; index++) renderer.create({ ...region, id: `region-${index}` });
    expect(() => renderer.create({ ...region, id: "ninth" })).toThrow(/eight/);
    expect(document.querySelectorAll('[role="region"]')).toHaveLength(8);
    renderer.teardown();
  });
  it("keeps Worker panels hidden and inert during ordinary host dialogs", () => {
    const renderer = createModWorkerPanelRenderer();
    const action = vi.fn();
    renderer.apply("probe", "mount", { id: "panel", root: { type: "button", label: "Run", action: "run" } }, undefined, action);
    setModHostDialogOpen(true);
    const root = document.querySelector<HTMLElement>('[role="region"]')!;
    root.querySelector("button")!.click();
    expect(root.style.visibility).toBe("hidden");
    expect(root.inert).toBe(true);
    expect(action).not.toHaveBeenCalled();
    setModHostDialogOpen(false);
    expect(root.style.visibility).toBe("");
    renderer.teardown("probe");
  });
  it("hands first-party pages a host-owned root and releases them on dismissal and teardown", async () => {
    const caps = CapabilitySet.fromManifest({ id: "pages", name: "Pages", version: "1.0.0", shape: "plugin", facets: ["plugin"], modApi: 1, capabilities: ["ui:panel.mount", "ui:region.create"] });
    const ctx = modPluginContext("pages", {}, undefined, {}, { capabilities: caps });
    const api = createApi2Host(ctx, { grants: caps, tier: "first-party", firstParty: { presentation: true } });
    const opened = await api.ui.mountPage!("order", (root) => {
      const button = document.createElement("button");
      button.textContent = "Send";
      root.append(button);
    }, { modal: true, label: "Order" });
    if (!opened.ok) throw new Error("refused");
    expect(opened.value.root.querySelector("button")?.textContent).toBe("Send");
    opened.value.close();
    await opened.value.closed;
    expect(opened.value.open).toBe(false);
    const overlay = await api.ui.overlay!();
    if (!overlay.ok) throw new Error("refused");
    expect(overlay.value.root).toBeInstanceOf(ShadowRoot);
    disposeApi2Host(api);
    expect(overlay.value.open).toBe(false);
    expect(createApi2Host(ctx, { grants: caps, tier: "public" }).ui.overlay).toBeUndefined();
    expect(createApi2Host(ctx, { grants: caps, tier: "public" }).ui.mountPage).toBeUndefined();
  });
  it("renders editable controls, reports typed values and refuses disabled buttons", () => {
    const renderer = createModWorkerPanelRenderer();
    const action = vi.fn();
    const dismissed = vi.fn();
    renderer.apply("form", "mount", { id: "settings", root: { type: "column", children: [
      { type: "input", label: "Key", action: "key", value: "F2" },
      { type: "checkbox", label: "Remember", action: "remember", checked: false },
      { type: "button", label: "Bind", action: "bind", disabled: true },
    ] } }, undefined, action, dismissed);
    const root = document.querySelector<HTMLElement>('[aria-label="form panel"]')!;
    const input = root.querySelector<HTMLInputElement>('input[type="text"]')!;
    input.value = "F3";
    input.dispatchEvent(new Event("input"));
    root.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();
    root.querySelector("button")!.click();
    expect(action.mock.calls).toEqual([["settings", "key", "F3"], ["settings", "remember", true]]);
    renderer.apply("form", "unmount", null, "settings");
    renderer.apply("form", "unmount", null, "settings");
    expect(dismissed).toHaveBeenCalledOnce();
    expect(root.isConnected).toBe(false);
    renderer.apply("form", "mount", { id: "settings", root: { type: "text", text: "Again" } });
    renderer.teardown("form");
  });

  it("owns a modal shadow root and accepts navigation and dismissal through the shared input door", () => {
    const renderer = createModWorkerPanelRenderer();
    const shadow = vi.spyOn(HTMLElement.prototype, "attachShadow");
    const action = vi.fn();
    const dismissed = vi.fn();
    try {
      renderer.apply("modal", "mount", { id: "order", modal: true, title: "Order", root: { type: "column", children: [
        { type: "button", label: "Send", action: "send" },
        { type: "checkbox", label: "Remember", action: "remember", checked: false },
      ] } }, undefined, action, dismissed);
      const root = shadow.mock.results[0]!.value as ShadowRoot;
      expect(document.querySelector('[role="dialog"]')?.getAttribute("aria-modal")).toBe("true");
      const key = (value: string) => dispatchUiInput({ key: { key: value, modifiers: { ctrl: false, shift: false, alt: false, meta: false }, repeat: false } });
      key("2");
      expect(root.activeElement?.textContent).toBe("Send");
      key("Enter");
      expect(action).toHaveBeenCalledWith("order", "send");
      key("2");
      key("Enter");
      expect(action).toHaveBeenCalledWith("order", "remember", true);
      key("Escape");
      expect(dismissed).toHaveBeenCalledOnce();
      expect(document.querySelector('[role="dialog"]')).toBeNull();
    } finally {
      renderer.teardown("modal");
      shadow.mockRestore();
    }
  });

  it("uses modal trade shortcuts and lets text fields receive offer digits", () => {
    const renderer = createModWorkerPanelRenderer();
    const shadow = vi.spyOn(HTMLElement.prototype, "attachShadow");
    const action = vi.fn();
    const key = (target: EventTarget, value: string): boolean =>
      target.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true, composed: true, cancelable: true }));
    installPanelKeyboardOwner();
    try {
      renderer.apply("trade", "mount", { id: "offer", modal: true, root: { type: "column", children: [
        { type: "input", label: "Your offer", action: "amount" },
        { type: "button", label: "Accept", action: "accept", key: "Enter" },
        { type: "button", label: "Remembered price", action: "repeat", key: "r" },
      ] } }, undefined, action);
      const root = shadow.mock.results[0]!.value as ShadowRoot;
      key(root.host, "Enter");
      key(root.host, "r");
      const input = root.querySelector("input")!;
      input.focus();
      expect(key(input, "r")).toBe(true);
      expect(key(input, "2")).toBe(true);
      expect(root.activeElement).toBe(input);
      expect(action.mock.calls).toEqual([["offer", "accept"], ["offer", "repeat"]]);
      key(input, "Enter");
      expect(action).toHaveBeenCalledTimes(3);
      expect(panelDescription({ id: "offer", root: { type: "button", label: "Leave", action: "leave", key: "Escape" } })).toBeNull();
    } finally {
      renderer.teardown("trade");
      setDomKeyboardOwner(undefined);
      shadow.mockRestore();
    }
  });

  it("accepts downloads as text and rejects paths and malformed control values", () => {
    expect(panelDescription({ id: "export", modal: true, root: { type: "download", label: "Export", name: "settings.json", text: "{}" } })).not.toBeNull();
    expect(panelDescription({ id: "export", root: { type: "download", label: "Export", name: "../settings.json", text: "{}" } })).toBeNull();
    expect(panelDescription({ id: "settings", root: { type: "checkbox", label: "Remember", action: "remember", checked: "yes" } })).toBeNull();
    expect(panelDescription({ id: "settings", root: { type: "input", label: "Key", action: "key", value: 1 } })).toBeNull();
    expect(panelDescription({ id: "settings", root: { type: "button", label: "Bind", action: "bind", disabled: "yes" } })).toBeNull();
  });

  it("sends gamepad input only to the top modal and retains the player's dismissal cooldown", () => {
    const renderer = createModWorkerPanelRenderer();
    const first = vi.fn();
    const second = vi.fn();
    const panel = { id: "edit", modal: true, root: { type: "button", label: "Run", action: "run" } };
    const key = (value: string) => dispatchUiInput({ key: { key: value, modifiers: { ctrl: false, shift: false, alt: false, meta: false }, repeat: false } });
    try {
      renderer.apply("first", "mount", panel, undefined, first);
      renderer.apply("second", "mount", panel, undefined, second);
      key("2");
      key("Enter");
      expect(first).not.toHaveBeenCalled();
      expect(second).toHaveBeenCalledWith("edit", "run");
      key("Escape");
      expect(() => renderer.apply("second", "mount", panel)).toThrow(/player just closed/);
      key("2");
      key("Enter");
      expect(first).toHaveBeenCalledWith("edit", "run");
    } finally {
      renderer.teardown("first");
      renderer.teardown("second");
    }
  });

  it("downloads a JSON blob and releases its URL", async () => {
    const renderer = createModWorkerPanelRenderer();
    const create = vi.fn(() => "blob:export");
    const revoke = vi.fn();
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("settings.json");
      expect(this.href).toBe("blob:export");
    });
    try {
      renderer.apply("download", "mount", { id: "export", root: { type: "download", label: "Export", name: "settings.json", text: "{}" } });
      document.querySelector<HTMLButtonElement>('[aria-label="download panel"] button')!.click();
      expect(create).toHaveBeenCalledOnce();
      expect((create.mock.calls[0] as unknown as [Blob])[0].type).toBe("application/json");
      await vi.waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:export"));
    } finally {
      renderer.teardown("download");
      click.mockRestore();
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
  it("cleans an API 2 mod's panels even when its stop callback throws", async () => {
    const renderer = createModWorkerPanelRenderer();
    const grants = CapabilitySet.fromManifest({ id: "probe", name: "Probe", version: "1.0.0", shape: "plugin", capabilities: ["ui:panel.mount"] });
    const plugin = api2Plugin({ api: ">=2.0.0 <3.0.0", start: async (mod) => {
      await mod.ui.mount({ id: "status", root: { type: "text", text: "Ready" } });
      await mod.ui.unmount("status");
      await mod.ui.mount({ id: "status", root: { type: "text", text: "Again" } });
    }, stop: () => { throw new Error("stop failed"); } }, () => ({ grants, panels: renderer }));
    plugin.register!({} as never, modPluginContext("probe", {}));
    for (let i = 0; i < 6; i++) await Promise.resolve();
    expect(document.querySelectorAll('[role="region"]')).toHaveLength(1);
    expect(() => plugin.uninstall!()).toThrow("stop failed");
    expect(document.querySelectorAll('[role="region"]')).toHaveLength(0);
  });
  it("unmounts one owner's panel and reports player dismissal once", () => {
    const renderer = createModWorkerPanelRenderer();
    const dismissed = vi.fn();
    const panel = { id: "status", title: "Status", root: { type: "text", text: "Ready" } };
    renderer.apply("one", "mount", panel, undefined, undefined, dismissed);
    renderer.apply("two", "mount", panel);
    renderer.unmount("two", "status");
    expect(document.querySelectorAll('[role="region"]')).toHaveLength(1);
    const close = document.querySelector<HTMLButtonElement>('[role="region"] button')!;
    close.click();
    expect(dismissed).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('[role="region"]')).toHaveLength(0);
    renderer.apply("one", "mount", panel);
    renderer.teardown("one");
    expect(document.querySelectorAll('[role="region"]')).toHaveLength(0);
  });
  it("suspends mounted and newly mounted API-2 panels through patches and input", () => {
    const renderer = createModWorkerPanelRenderer();
    const action = vi.fn();
    const panel = { id: "status", root: { type: "button", label: "Run", action: "run" } };
    renderer.apply("old", "mount", panel, undefined, action);
    const restore = suspendModPanels();
    const nested = suspendModPanels();
    try {
      renderer.apply("new", "mount", panel, undefined, action);
      renderer.apply("old", "patch", { visible: true }, "status");
      restore();
      for (const root of document.querySelectorAll<HTMLElement>('[role="region"]')) {
        expect(root.style.visibility).toBe("hidden");
        expect(root.inert).toBe(true);
        root.querySelector("button")!.click();
      }
      expect(action).not.toHaveBeenCalled();
      renderer.apply("new", "patch", { visible: false }, "status");
    } finally {
      restore();
      nested();
    }
    const roots = document.querySelectorAll<HTMLElement>('[role="region"]');
    expect(roots[0]!.style.visibility).toBe("");
    expect(roots[1]!.hidden).toBe(true);
    roots[0]!.querySelector("button")!.click();
    expect(action).toHaveBeenCalledOnce();
    renderer.teardown("old");
    renderer.teardown("new");
  });
  it("accepts only text, buttons, and simple layout", () => {
    expect(panelDescription({
      id: "status",
      title: "Status",
      root: { type: "row", children: [
        { type: "text", text: "Ready" },
        { type: "button", label: "Refresh", action: "refresh" },
      ] },
    })).not.toBeNull();
    expect(panelDescription({ id: "status", root: { type: "html", markup: "<b>no</b>" } })).toBeNull();
    expect(panelPatch({ visible: false })).not.toBeNull();
    expect(panelPatch({ style: "position:fixed" })).toBeNull();
  });
});

it("limits each mod's panels without borrowing another mod's allocation", () => {
  const renderer = createModWorkerPanelRenderer();
  try {
    for (let i = 0; i < 8; i++) renderer.apply("limited", "mount", { id: "panel-" + i, root: { type: "text", text: "Panel" } });
    expect(() => renderer.apply("limited", "mount", { id: "overflow", root: { type: "text", text: "Panel" } })).toThrow();
    expect(() => renderer.apply("another", "mount", { id: "available", root: { type: "text", text: "Panel" } })).not.toThrow();
  } finally { renderer.teardown("limited"); renderer.teardown("another"); }
});

describe("bounded Worker message sizes", () => {
  it.each([null, false, 1e30, "\u0000\n\t\b\f\r\"\\", "\u00e9\u4e00", "\ud800", "\udc00", "\ud83d\ude00", { a: [0, true, null], "\u00e9": "value" }])("matches serialized UTF-8 size for %j", (value) => {
    const size = payloadBytes(value);
    expect(boundedPayloadBytes(value, size)).toBe(size);
    expect(() => boundedPayloadBytes(value, size - 1)).toThrow(/larger than/);
  });
});
