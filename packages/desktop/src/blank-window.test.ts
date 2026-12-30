/**
 * The three ways the desktop window goes black without saying anything.
 *
 * The renderer has a crash screen of its own (web/src/crash-screen.ts) and it
 * covers everything the page can catch. It cannot catch these:
 *
 *   - **render-process-gone** - the process that would draw the crash screen is
 *     the one that died.
 *   - **unresponsive** - the renderer is wedged, so nothing in it runs.
 *   - **did-fail-load** - there is no page yet.
 *
 * All three look identical to a player: a black window. Each now raises a
 * dialog from the MAIN process, which is the only side still running.
 *
 * Asserted against the source because these are Electron event registrations -
 * there is no return value to check and no way to fire `render-process-gone` in
 * a unit test. The weakness of a source assertion is real (a handler could be
 * registered and do nothing), so what is pinned here is the pair that matters:
 * the event is listened for, AND a dialog is what it raises.
 */

import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";

const MAIN = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), "main.ts"),
  "utf8",
);

/** Source with block and line comments removed - a comment is not behaviour. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//gu, "").replace(/^[^\n"'`]*\/\/.*$/gmu, "");
}

const CODE = stripComments(MAIN);

/** The `on("<event>", ...)` registration and the ~900 characters after it. */
function handler(event: string): string {
  const at = CODE.indexOf(`"${event}"`);
  expect(at, `nothing listens for "${event}"`).toBeGreaterThan(-1);
  return CODE.slice(at, at + 900);
}

describe("--lab-hidden", () => {
  it("Assert save restore precedes opening the Chromium session", () => {
    const start = CODE.indexOf("async function start()");
    const restore = CODE.indexOf("await applyRestorePoints()", start);
    const session = CODE.indexOf("session.defaultSession", start);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(restore).toBeGreaterThan(start);
    expect(session).toBeGreaterThan(restore);
  });

  it("BrowserWindow / second-instance / before-input-event", () => {
    expect(CODE).toMatch(/hiddenLab = hiddenLabLaunch\(process\.argv\)/u);
    expect(CODE).toMatch(/hiddenLab \? \{ show: false, focusable: false, skipTaskbar: true \}/u);
    expect(CODE).toMatch(/fullscreen: !hiddenLab && startState\.fullscreen/u);
    expect(CODE).toMatch(/if \(!hiddenLab && startState\.maximized[^\n]+win\.maximize\(\)/u);
    expect(CODE).toMatch(/if \(!hiddenLab\) win\.setFullScreen\(/u);
    expect(CODE).toMatch(/if \(!hiddenLab\) win\.webContents\.toggleDevTools\(/u);
    expect(handler("second-instance")).toMatch(/if \(hiddenLab \|\| hiddenLabLaunch\(argv\)\) return;[\s\S]*?win\.focus\(\)/u);
  });

  it("showMessageBox / showOpenDialog / will-download", () => {
    expect(CODE).toMatch(/if \(hiddenLab\) \{[^}]*return \{ response: -1, checkboxChecked: false \};\s*\}\s*const existing/u);
    expect(CODE).toMatch(/choose: async \(entry, owner\) => \{\s*if \(hiddenLab\) return null;[^}]*dialog\.showOpenDialog\(/u);
    expect(CODE).toMatch(/autoApprove: labShell\(\) && !hiddenLab/u);
    expect(CODE).toMatch(/disableDialogs: true/u);
    expect(CODE).toMatch(/if \(hiddenLab\) \{[^}]*"will-download", \(event\) => event\.preventDefault\(\)/u);
  });

  it("keeps the hidden renderer unthrottled", () => {
    expect(CODE).toMatch(/hiddenLab \? \{ backgroundThrottling: false/u);
    expect(CODE).toMatch(/setBackgroundThrottling\(!hiddenLab && !active\)/u);
  });

  function navigate(sendCommand?: () => Promise<void>, hiddenLab = true) {
    const start = MAIN.indexOf('\n  if (hiddenLab) {', MAIN.indexOf('win.webContents.on("did-fail-load"'));
    const end = MAIN.indexOf("\n}", start);
    const events: string[] = [];
    const loadURL = vi.fn(async (url: string) => { events.push(url); });
    const command = vi.fn(sendCommand ?? (() => {
      events.push("intercept");
      return loadURL.mock.calls.length === 0 ? new Promise<void>(() => {}) : Promise.resolve();
    }));
    const app = { exit: vi.fn() };
    const mainLog = vi.fn();
    const attach = vi.fn();
    const once = vi.fn();
    const isDestroyed = vi.fn(() => false);
    const detach = (reason: string) => once.mock.calls[0]?.[1](null, reason);
    const code = stripTypeScriptTypes(`(async () => {${MAIN.slice(start, end)}})()`);
    const done = runInNewContext(code, {
      hiddenLab, win: { loadURL, isDestroyed, webContents: { debugger: { attach, sendCommand: command, once } } },
      app, mainLog, APP_ORIGIN: "neo-angband://game", rendererQuery: () => "", process: { argv: [] },
      setTimeout, clearTimeout, setImmediate,
    }) as Promise<void>;
    return { events, loadURL, command, app, mainLog, attach, once, isDestroyed, detach, done };
  }

  it("commits an inert document before the debugger command and loads the game after cancellation is armed", async () => {
    const { events, command, done, once, attach } = navigate();
    await Promise.race([done, new Promise<void>((resolve) => setImmediate(resolve))]);
    expect(events).toEqual(["about:blank", "intercept", "neo-angband://game/"]);
    expect(once).toHaveBeenCalledBefore(attach);
    expect(command).toHaveBeenCalledWith("Page.setInterceptFileChooserDialog", { enabled: true, cancel: true });
  });

  it("never loads game scripts if chooser interception stalls", async () => {
    vi.useFakeTimers();
    try {
      const { app, done, loadURL, mainLog } = navigate(() => new Promise(() => {}));
      await vi.runAllTimersAsync();
      await done;
      expect(loadURL.mock.calls).toEqual([["about:blank"]]);
      expect(mainLog).toHaveBeenCalledWith("error", "Page.setInterceptFileChooserDialog", "File chooser cancellation timed out.");
      expect(app.exit).toHaveBeenCalledWith(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("exits if chooser interception is rejected", async () => {
    const failed = navigate(() => Promise.reject(new Error("command refused")));
    await failed.done;
    expect(failed.loadURL.mock.calls).toEqual([["about:blank"]]);
    expect(failed.app.exit).toHaveBeenCalledWith(1);
  });

  it.each(["DevTools replaced the session", "target closed"])("exits on %s with the chooser command pending", async (reason) => {
    let completeCommand!: () => void;
    const command = new Promise<void>((resolve) => { completeCommand = resolve; });
    const pending = navigate(() => command);
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(pending.command).toHaveBeenCalledOnce();
    pending.detach(reason);
    completeCommand();
    await pending.done;
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(pending.app.exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(pending.loadURL.mock.calls).toEqual([["about:blank"]]);
  });

  it.each(["DevTools replaced the session", "target closed"])("exits on %s after setup if the window survives", async (reason) => {
    const armed = navigate();
    await armed.done;
    armed.detach(reason);
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(armed.app.exit).toHaveBeenCalledExactlyOnceWith(1);
  });

  it("allows ordinary destruction when the detach event precedes window teardown", async () => {
    const closed = navigate();
    await closed.done;
    closed.detach("target closed");
    closed.isDestroyed.mockReturnValue(true);
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(closed.app.exit).not.toHaveBeenCalled();
  });

  it("starts an ordinary game without attaching a debugger", async () => {
    const { attach, command, done, loadURL } = navigate(undefined, false);
    await done;
    expect(loadURL.mock.calls).toEqual([["neo-angband://game/"]]);
    expect(attach).not.toHaveBeenCalled();
    expect(command).not.toHaveBeenCalled();
  });
});

describe("a window that goes blank says why", () => {
  it("parents native messages to a visible game window", () => {
    const start = CODE.indexOf("async function showGameMessageBox");
    const end = CODE.indexOf("async function confirmAction", start);
    const body = CODE.slice(start, end);
    expect(body).toMatch(/win\.show\(\)/u);
    expect(body).toMatch(/win\.focus\(\)/u);
    expect(body).toMatch(/dialog\.showMessageBox\(win,/u);
    expect(CODE.match(/dialog\.showMessageBox\(/gu)).toHaveLength(1);
  });

  it("reports a dead renderer process", () => {
    const h = handler("render-process-gone");
    expect(h).toMatch(/showGameMessageBox\(win,/u);
    /* The one sentence a permadeath player needs before any of the rest. */
    expect(h).toMatch(/not touched/u);
    expect(h).toMatch(/issues/u);
  });

  it("offers a way out of a wedged renderer instead of only announcing it", () => {
    const h = handler("unresponsive");
    expect(h).toMatch(/showGameMessageBox\(win,/u);
    /* Two buttons, because "unresponsive" is often just a slow level
     * generation - the player decides whether to wait. */
    expect(h).toMatch(/buttons:/u);
    expect(h).toMatch(/reload\(\)/u);
  });

  it("reports a failed load, and does not shout at its own startup", () => {
    const h = handler("did-fail-load");
    expect(h).toMatch(/showGameMessageBox\(win,/u);
    /* ERR_ABORTED (-3) is what a navigation replaced by another one reports.
     * Treating it as a failure would raise a dialog during a normal launch. */
    expect(h).toMatch(/=== -3|code === -3/u);
    expect(h).toMatch(/isMainFrame/u);
  });
});
