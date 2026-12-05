import { describe, expect, it, vi } from "vitest";
import {
  engineFloor,
  firstPartyRepositories,
  floorVerdict,
  newestCoreTag,
  publishedCoreVersion,
  readModManifest,
} from "./mod-engine-floor.mjs";

describe("engine floors", () => {
  it.each([
    ["1.23.0-beta.9", "1.23.0-beta.10", "lags"],
    ["1.23.0-beta.10", "1.23.0-beta.9", "ok"],
    ["1.23.0-beta.10", "1.23.0", "lags"],
    ["1.23.0", "1.23.0+build.7", "ok"],
  ])("compares %s with %s as %s", (floor, published, status) => {
    expect(floorVerdict({ name: "Example", engine: `>=${floor}` }, published))
      .toEqual({ name: "Example", floor, published, status });
  });

  it.each([
    ["1.23.0-beta.5", "1.23.0-beta.5"],
    ["^1.22.0 >=1.23.0-beta.5 <2.0.0", "1.23.0-beta.5"],
    ["~1.23", "1.23.0"],
    ["1.23.x", "1.23.0"],
    [">1.23.0-beta.5", "1.23.0-beta.5.0"],
    [">1.23.0", "1.23.1-0"],
    ["<2.0.0", null],
    ["*", null],
    [undefined, null],
  ])("finds the minimum of %s", (range, floor) => {
    expect(engineFloor(range)).toBe(floor);
  });

  it("uses the floor even when an upper bound excludes the published version", () => {
    const manifest = { data: { id: "example", engine: { range: ">=1.20.0 <1.23.0-beta.5" } } };
    expect(floorVerdict(manifest, "1.23.0-beta.6")).toEqual({
      name: "example", floor: "1.20.0", published: "1.23.0-beta.6", status: "lags",
    });
  });

  it("reports an absent floor and rejects invalid or impossible ranges", () => {
    expect(floorVerdict({}, "1.23.0-beta.6")).toMatchObject({ floor: null, status: "lags" });
    expect(() => engineFloor(">=9.0.0 bad")).toThrow(/malformed/u);
    expect(() => engineFloor(">=2.0.0 <1.0.0")).toThrow(/empty engine range/u);
  });

  it("flags all nine entries when the published beta advances by one", () => {
    const repos = firstPartyRepositories();
    expect(repos).toHaveLength(9);
    const check = (version) => repos.map((id) =>
      floorVerdict({ data: { id, engine: { range: ">=1.23.0-beta.5" } } }, version).status);
    expect(check("1.23.0-beta.5")).toEqual(Array(9).fill("ok"));
    expect(check("1.23.0-beta.6")).toEqual(Array(9).fill("lags"));
  });
});

describe("version and repository inputs", () => {
  it("follows the latest and next npm dist-tags by SemVer precedence", async () => {
    const get = vi.fn(async () => ({
      ok: true,
      json: async () => ({ latest: "1.22.0", next: "1.23.0-beta.10" }),
    }));
    expect(await publishedCoreVersion(get)).toBe("1.23.0-beta.10");
    expect(get).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/registry\.npmjs\.org\/.+\/dist-tags$/u));
    expect(newestCoreTag({ latest: "1.23.0", next: "1.23.0-beta.10" })).toBe("1.23.0");
    expect(() => newestCoreTag({})).toThrow(/no latest or next/u);
  });

  it("reads the default-branch manifest from a repository address", async () => {
    const manifest = { name: "Example", engine: ">=1.23.0" };
    const get = vi.fn(async () => ({ ok: true, json: async () => manifest }));
    expect(await readModManifest("https://github.com/example/mod.git", { fetch: get })).toEqual(manifest);
    expect(get).toHaveBeenCalledWith(
      "https://api.github.com/repos/example/mod/contents/manifest.json",
      { headers: expect.objectContaining({ accept: "application/vnd.github.raw+json" }) },
    );
  });
});
