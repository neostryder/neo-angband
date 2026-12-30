// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pickZipFile } from "./mod-zip-source";
import { pickTextFile } from "./userdir";

describe.each([
  { kind: "zip", pick: pickZipFile, expected: { name: "test.zip", bytes: new Uint8Array([1, 2]) } },
  { kind: "text", pick: () => pickTextFile(".json"), expected: { name: "test.zip", text: "{}" } },
])("$kind file picker", ({ pick, expected }) => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    const input = document.querySelector("input[type=file]");
    input?.dispatchEvent(new Event("cancel"));
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("settles on cancel without focus and removes the focus listener", async () => {
    const result = pick();
    const input = document.querySelector("input[type=file]")!;
    input.dispatchEvent(new Event("cancel"));
    expect(input.isConnected).toBe(false);
    expect(await result).toBeNull();

    window.dispatchEvent(new Event("focus"));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("waits for change after focus and keeps the selection while the file is read", async () => {
    const settled = vi.fn();
    const result = pick();
    void result.then(settled);
    const input = document.querySelector("input[type=file]")!;
    let finishRead!: () => void;
    const reading = new Promise<void>((resolve) => { finishRead = resolve; });
    window.dispatchEvent(new Event("focus"));
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).not.toHaveBeenCalled();

    Object.defineProperty(input, "files", { value: [{
      name: expected.name,
      arrayBuffer: () => reading.then(() => new Uint8Array([1, 2]).buffer),
      text: () => reading.then(() => "{}"),
    }] });
    input.dispatchEvent(new Event("change"));
    await vi.runAllTimersAsync();
    expect(settled).not.toHaveBeenCalled();

    finishRead();
    expect(await result).toEqual(expected);
    expect(input.isConnected).toBe(false);
  });

  it("falls back to focus when no file event arrives", async () => {
    const result = pick();
    window.dispatchEvent(new Event("focus"));
    await vi.runAllTimersAsync();
    expect(await result).toBeNull();
    expect(document.querySelector("input[type=file]")).toBeNull();
  });
});
