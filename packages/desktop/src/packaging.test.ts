/**
 * The electron-builder configuration, checked before a tag spends twenty
 * minutes finding out.
 *
 * THE DEFECT THIS EXISTS FOR. The first release workflow built Windows and
 * macOS and failed on Linux, with:
 *
 *   executableName contains characters that cannot be safely used in file
 *   paths: @rpgm-toolsneo-angband-desktop
 *
 * Left unset, `linux.executableName` is derived from the package `name`, and
 * this one is scoped. Windows and macOS name their output from `productName`, so
 * they were fine - which is exactly why nobody found it: two thirds of the
 * matrix went green and the draft release looked plausible until you counted
 * the files in it.
 *
 * A build config is only ever exercised by a build, and the build that
 * exercises it is the one at the end of a release. These are the properties
 * that can be checked in a second instead.
 */

import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

interface BuildConfig {
  productName: string;
  win?: { target?: unknown[] };
  mac?: { target?: unknown[]; artifactName?: string };
  linux?: {
    target?: unknown[];
    executableName?: string;
    syncDesktopName?: boolean;
    artifactName?: string;
  };
}

const manifest = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "..", "package.json"),
    "utf8",
  ),
) as { name: string; version: string; homepage?: string; author?: string; desktopName?: string; build: BuildConfig };

const build = manifest.build;

/** electron-builder's own rule for a name it will put in a path. */
const SAFE_IN_A_PATH = /^[A-Za-z0-9 ._-]+$/u;

describe("the Linux build can name its own executable", () => {
  it("sets executableName rather than inheriting the scoped package name", () => {
    expect(
      build.linux?.executableName,
      `linux.executableName is unset, so electron-builder will derive it from ` +
        `"${manifest.name}" and refuse the result`,
    ).toBeTruthy();
  });

  it("uses only characters electron-builder will put in a path", () => {
    const name = build.linux?.executableName ?? "";
    expect(SAFE_IN_A_PATH.test(name), `"${name}" is not path-safe`).toBe(true);
    /* The specific failure: a scope survives as a bare @, and the slash is
     * dropped rather than replaced, which is how the two halves ran together. */
    expect(name).not.toContain("@");
    expect(name).not.toContain("/");
  });

});

describe("the config is one electron-builder will accept", () => {
  /*
   * THE SECOND FAILURE, and the more instructive one. The fix above shipped
   * with `desktopName` and `synchronizeDesktopName` under `linux`. Neither
   * exists - the option is `syncDesktopName` - and `LinuxConfiguration` sets
   * `additionalProperties: false`, so electron-builder refused the whole
   * object. It validates the ENTIRE config on every platform, so a bad key
   * under `linux` failed the Windows and macOS jobs too: attempt one built two
   * platforms of three, attempt two built none.
   *
   * The test that was supposed to catch it asserted `linux.desktopName` was
   * truthy. It passed, because the config and the test were written by the same
   * hand in the same minute with the same wrong key - a test agreeing with its
   * author rather than with the tool. So the check is now against
   * electron-builder's OWN scheme.json, which ships in the package it is
   * checking and moves when the builder moves.
   */
  const scheme = JSON.parse(
    readFileSync(
      createRequire(
        createRequire(import.meta.url).resolve("electron-builder/package.json"),
      ).resolve("app-builder-lib/scheme.json"),
      "utf8",
    ),
  ) as {
    definitions: Record<
      string,
      { properties?: Record<string, unknown>; additionalProperties?: boolean }
    >;
  };

  /** Keys the schema does not define, for a section that forbids extras. */
  function unknownKeys(section: string, value: object | undefined): string[] {
    const def = scheme.definitions[section];
    expect(def, `${section} is not in electron-builder's schema`).toBeDefined();
    if (def?.additionalProperties !== false) return [];
    const known = new Set(Object.keys(def.properties ?? {}));
    return Object.keys(value ?? {}).filter((k) => !known.has(k));
  }

  for (const [section, key] of [
    ["LinuxConfiguration", "linux"],
    ["WindowsConfiguration", "win"],
    ["MacConfiguration", "mac"],
    ["NsisOptions", "nsis"],
  ] as const) {
    it(`uses no invented keys under ${key}`, () => {
      const value = (build as unknown as Record<string, object | undefined>)[key];
      expect(
        unknownKeys(section, value),
        `electron-builder does not know these ${key} options, and it refuses ` +
          `the whole config - including on the other two platforms`,
      ).toEqual([]);
    });
  }

  it("still asks for a desktop entry, and puts each half where it is read", () => {
    /* Kept as its own assertion rather than folded into the schema check: the
     * schema says a key is spelled right, not that it is set here - and this
     * particular setting is SPLIT across two places, which is what made it easy
     * to get wrong twice. `syncDesktopName` is a build option;
     * `desktopName` is manifest metadata at the ROOT (LinuxTargetHelper reads
     * `packager.info.metadata.desktopName`), and putting it under `linux` is
     * what produced an invalid configuration object. Verified by running
     * electron-builder locally until the warning stopped. */
    expect(build.linux?.syncDesktopName).toBe(true);
    expect(manifest.desktopName).toMatch(/\.desktop$/u);
  });
});

describe("the Linux package targets have the metadata they demand", () => {
  /*
   * THE THIRD FAILURE, and the reason this block enumerates rather than
   * spot-checks. With the schema finally satisfied, the Linux job got as far as
   * `FpmTarget.checkOptions()` and stopped on
   *
   *   Please specify project homepage
   *
   * fpm builds the .deb, and it wants packaging metadata that no other target
   * asks for. Each of these was found one tag at a time; the list below is read
   * off `app-builder-lib/out/targets/FpmTarget.js` -
   * `computeFpmMetaInfoOptions()` - which is where they are enforced, so all of
   * them are checked at once instead of one per release.
   *
   * `computePackageUrl()` accepts `homepage`, or falls back to a GitHub
   * `repository` field. Both are set; the test requires the explicit one,
   * because the fallback depends on the repository being parseable as GitHub
   * and that is a longer chain to be quietly wrong about.
   */
  const NEEDS_FPM = new Set(["deb", "rpm", "freebsd", "pacman", "apk", "p5p"]);
  const targets = (build.linux?.target ?? []).map((t) =>
    typeof t === "string" ? t : ((t as { target?: string }).target ?? ""),
  );

  it("declares a homepage, which fpm refuses to build without", () => {
    if (!targets.some((t) => NEEDS_FPM.has(t))) return;
    expect(
      manifest.homepage,
      `linux.target includes ${targets.filter((t) => NEEDS_FPM.has(t)).join(", ")}, ` +
        `and fpm fails the whole Linux job without a homepage`,
    ).toMatch(/^https?:\/\//u);
  });

  it("names a maintainer, or an author with an email for one to be built from", () => {
    if (!targets.some((t) => NEEDS_FPM.has(t))) return;
    const maintainer = (build.linux as { maintainer?: string } | undefined)?.maintainer;
    const authorEmail = /<[^>]+@[^>]+>/u.test(manifest.author ?? "");
    expect(
      Boolean(maintainer) || authorEmail,
      "fpm needs linux.maintainer, or an author with an email address",
    ).toBe(true);
  });
});

describe("the macOS bundle gets a signature of some kind", () => {
  /*
   * THE FOURTH THING THIS FILE IS ABOUT, and the one with the worst symptom.
   *
   * With no Apple Developer identity, MacPackager.sign finds nothing and returns
   * false, so nothing seals the bundle: measured on the 0.15.3 zip, ZERO
   * `_CodeSignature` directories, on the app and on all four helper apps. On
   * Apple Silicon that is not "unsigned", it is unrunnable - the kernel requires
   * at least an ad-hoc signature on an arm64 Mach-O, and macOS reports the
   * refusal as "is damaged and can't be opened".
   *
   * A NAME IS NOT A HOOK, which is the lesson of the desktopName/syncDesktopName
   * pair three blocks up: the config can point at a script that is not there, and
   * electron-builder would only find out during a release. So the file is read,
   * and it has to export the hook and reach for codesign.
   */
  const afterPack = (manifest.build as unknown as { afterPack?: string }).afterPack;

  it("declares an afterPack hook", () => {
    expect(afterPack, "no afterPack: the macOS app ships with no signature").toBeTruthy();
  });

  it("the hook file exists and ad-hoc signs", () => {
    const src = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), "..", afterPack ?? ""),
      "utf8",
    );
    expect(src).toContain("exports.default");
    /* `-` IS the ad-hoc identity; signing with anything else here would need a
     * certificate this project does not have. */
    expect(src).toMatch(/"--sign",\s*"-"/u);
    expect(src).toContain("darwin");
    /* And it must not be able to fail a release: Windows and Linux artifacts of
     * the same run do not deserve to die for a macOS signing problem. */
    expect(src).toContain("catch");
  });
});

describe("what a macOS user is told to do is what macOS does", () => {
  /*
   * THE DEFECT: three places told the reader to "right-click the app and choose
   * Open". That was the standard answer for a decade, and Apple deleted the
   * bypass in macOS 15 Sequoia - on 15 and later it produces exactly the same
   * refusal as a double-click. So the instructions did not merely omit the real
   * route (System Settings -> Privacy & Security -> Open Anyway), they sent
   * people down one that cannot work, on the newest OS, for an app whose own
   * dialog offers nothing but Done and Move to Trash.
   *
   * Instructions rot silently, and this is the shape that rots worst: advice
   * that USED to be right. So it is asserted rather than reviewed, in every file
   * that carries it - and the assertion is on the ABSENCE of the dead advice as
   * well as the presence of the live route, because adding the new steps without
   * deleting the old ones leaves two answers and no way to tell which is current.
   */
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const SOURCES = ["README.md", "docs/INSTALL.md", ".github/workflows/release.yml"];

  for (const rel of SOURCES) {
    const text = readFileSync(join(ROOT, rel), "utf8");

    it(`${rel} does not give the right-click -> Open advice Apple removed`, () => {
      /* Ctrl-click too: it is the same gesture under another name, and it is the
       * spelling Apple's own old documentation used. Verified against the exact
       * sentence that was in all three files - "right-click the app and choose
       * *Open*" - and against "Ctrl-click the app and choose Open". */
      expect(text).not.toMatch(
        /(right-?click|ctrl-?click)[^.\n]{0,40}(and )?(choose|select)\s+\*?Open\*?/iu,
      );
    });

    it(`${rel} names the route that works: Privacy & Security -> Open Anyway`, () => {
      expect(text).toMatch(/Privacy & Security/u);
      expect(text).toMatch(/Open Anyway/u);
    });
  }

  it("says which build Apple Silicon wants, since both are on the page", () => {
    for (const rel of SOURCES) {
      const text = readFileSync(join(ROOT, rel), "utf8");
      expect(text, rel).toMatch(/arm64|Apple Silicon/u);
    }
  });

  it("does not offer the Intel build as a thing that runs through Rosetta", () => {
    /*
     * THE SAME ROT, TWICE IN ONE RELEASE. The right-click assertion above exists
     * because advice that used to be right is the kind that rots silently. These
     * three files then said, in the same paragraph, "the Intel one runs on an
     * M-series Mac through Rosetta 2 - it works and it is slower", which was
     * true when written and is being withdrawn under it: macOS 27 deletes
     * Rosetta 2 during installation, and macOS 28 keeps it only for a named set
     * of old games. On a Mac without it the Intel build does not run slowly, it
     * does not run.
     *
     * That also retires a CAUSAL claim this file used to make - that an unsigned
     * arm64 bundle reads as a bad download and pushes people onto the Intel
     * build and Rosetta, so a signing fault surfaces as a speed complaint. The
     * signing defect is real and measured either way; the speed story needed
     * Rosetta to exist, so it is gone rather than restated.
     */
    for (const rel of SOURCES) {
      const text = readFileSync(join(ROOT, rel), "utf8");
      expect(text, rel).not.toMatch(/(runs?|running)[^.\n]{0,60}(through|via|under)\s+Rosetta/iu);
    }
  });
});

describe("a macOS download says which Mac it is for", () => {
  /*
   * THE DEFECT: the release page carried `Neo.Angband-0.16.0-arm64.dmg` and
   * `Neo.Angband-0.16.0.dmg`, and the second one is the INTEL build. Nothing
   * says so. electron-builder's default artifactName interpolates `${arch}`
   * only when the arch is not x64, so the Intel artifact is the one with no
   * label - and beside an explicitly-labelled arm64 file, an unlabelled one
   * reads as "the normal one", or as universal - it was read as universal on
   * the release page within a day of being uploaded.
   *
   * The cost is not cosmetic and it is getting worse: Apple is withdrawing
   * Rosetta 2 (macOS 27 removes it at install, macOS 28 keeps it for a named
   * set of old games), so on a current Apple Silicon Mac the mislabelled file
   * does not run slowly, it does not run.
   *
   * `arch` is therefore mandatory in the template. Asserted on the STRING
   * rather than on a produced filename because these artifacts only exist
   * after a twenty-minute release build - the whole premise of this file.
   */
  it("puts the architecture in every macOS artifact name", () => {
    const template = build.mac?.artifactName;
    expect(
      template,
      "mac.artifactName is unset, so electron-builder omits the arch on x64 and " +
        "the Intel build ships with no label",
    ).toBeTruthy();
    expect(template).toContain("${arch}");
  });

  it("declares both architectures, since neither is universal", () => {
    /* If a universal target ever replaces these, this test should be the thing
     * that fails and gets rewritten - not the download page. */
    const json = JSON.stringify(build.mac?.target ?? []);
    expect(json).toContain("arm64");
    expect(json).toContain("x64");
  });
});

describe("publishing an 0.x release does not present it as stable", () => {
  /*
   * The workflow publishes a release as soon as its build finishes - there is
   * no draft step and no human publish gate any more (CLAUDE.md, "Releases").
   * Safety instead comes from ci.yml's play-smoke gate on the pre-tag commit,
   * which is what makes an auto-publish safe: a crash cannot reach a tag in
   * the first place. What still needs guarding is a different claim: pressing
   * publish on an 0.x tag without --prerelease marks it "Latest release", and
   * an alpha would then be the thing GitHub's API, the repository sidebar and
   * every "download latest" link point at.
   */
  const workflow = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", ".github", "workflows", "release.yml"),
    "utf8",
  );

  it("passes --prerelease for a 0.x tag", () => {
    expect(workflow).toContain("--prerelease");
    /* And it must be CONDITIONAL: hard-coding it would keep flagging releases
     * as pre-release after 1.0, which is the same defect facing the other way. */
    expect(workflow).toMatch(/0\.\*[|)]/u);
  });
});

describe("the updater's two halves name the same repository", () => {
  /*
   * The string is deliberately NOT shared, because the two copies answer
   * different questions: the renderer's decides which API to ASK, and the main
   * process's decides what it is willing to FETCH. Only the second is a security
   * boundary - a renderer talked into a different catalogue must not be able to
   * bring its own download host with it.
   *
   * Two copies of a rule is how one of them quietly stops matching, though (see
   * the duplicated-check family of bugs in this codebase), so the agreement is
   * asserted rather than assumed.
   */
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const read = (rel: string): string => readFileSync(join(ROOT, rel), "utf8");
  const repoIn = (src: string): string | undefined =>
    /UPDATE_REPO = "([^"]+)"/u.exec(src)?.[1];

  it("agrees on the repository", () => {
    const renderer = repoIn(read("packages/web/src/update.ts"));
    const main = repoIn(read("packages/desktop/src/updater.ts"));
    expect(renderer, "no UPDATE_REPO in web/src/update.ts").toBeTruthy();
    expect(main).toBe(renderer);
  });

  it("names THIS project, not whatever repo was convenient to test against", () => {
    /*
     * Agreement is symmetric, so it cannot see the one edit most likely to
     * happen: this feature is untestable end-to-end until a release is
     * published, so verifying it meant temporarily pointing the check at a repo
     * that already had some - upstream angband/angband. That edit was reverted
     * and the agreement test above caught it only because one half was patched.
     * Patch both, which is the natural thing to do when the first attempt does
     * not work, and every check in this suite goes green while the game offers
     * players somebody else's version numbers as a Neo Angband upgrade.
     *
     * So the value is asserted, not just its consistency. A real repository
     * change is one line here; a debugging pointer is a failure.
     */
    for (const rel of ["packages/web/src/update.ts", "packages/desktop/src/updater.ts"]) {
      expect(repoIn(read(rel)), rel).toBe("neostryder/neo-angband");
    }
  });

  it("derives the asset prefix from the productName that names the files", () => {
    /*
     * ASSET_PREFIX is the second, independent answer to "is this the app's own file", and
     * like any hardcoded name it can fall behind the thing it describes. Its
     * failure mode is silence - a release cut under a different productName
     * would simply never be offered - so it is derived from the same
     * productName electron-builder interpolates into every artifactName, with
     * spaces replaced by dots the way electron-builder does it.
     */
    const prefix = /ASSET_PREFIX = "([^"]+)"/u.exec(read("packages/web/src/update.ts"))?.[1];
    expect(prefix, "no ASSET_PREFIX in web/src/update.ts").toBeTruthy();
    const pkg = JSON.parse(read("packages/desktop/package.json")) as {
      build: { productName: string; mac: { artifactName: string }; linux: { artifactName: string } };
    };
    expect(prefix).toBe(`${pkg.build.productName.replace(/ /gu, ".").toLowerCase()}-`);
    /* And the templates really do lead with it, so the derivation is not a
     * coincidence between two strings that happen to agree today. */
    for (const t of [pkg.build.mac.artifactName, pkg.build.linux.artifactName]) {
      expect(t.startsWith("${productName}-"), t).toBe(true);
    }
  });

  it("marks edge builds with the string the game looks for", () => {
    /*
     * CI stamps `-edge.<n>` (tools/version.mjs) and the game decides what an
     * early-channel build IS by looking for `-edge.` in the version
     * (EDGE_MARKER, update.ts). Two files, no import between them, and if they
     * drift the whole early channel goes quiet: builds keep being published and
     * `releasesIn("early", ...)` stops recognising any of them as edge builds,
     * so they are filtered out of every channel including their own.
     */
    const marker = /EDGE_MARKER = "([^"]+)"/u.exec(read("packages/web/src/update.ts"))?.[1];
    expect(marker, "no EDGE_MARKER in web/src/update.ts").toBeTruthy();
    const stamped = /-edge\.\$\{nRaw\}/u.test(read("tools/version.mjs"));
    expect(stamped, "tools/version.mjs no longer stamps -edge.<n>").toBe(true);
    expect(marker).toBe("-edge.");
  });

  it("keeps per-commit tags away from the workflows that cut releases", () => {
    /*
     * edge.yml tags EVERY commit on master, because the updater orders builds by
     * semver and a tag is where a release's version comes from. Both other
     * tag-triggered workflows match `v*`, so without an exclusion each commit
     * would also draft a GitHub Release and publish a set of npm packages -
     * and an npm version, once published, cannot be reused.
     */
    for (const wf of ["release.yml", "publish-npm.yml"]) {
      const text = read(`.github/workflows/${wf}`);
      expect(text, wf).toMatch(/tags:\s*\["v\*",\s*"!v\*-edge\.\*"\]/u);
    }
  });

  it("publishes an edge build as a pre-release, never as Latest", () => {
    /* A non-prerelease becomes "Latest release" on the repository front page.
     * A build of an arbitrary commit must never be the thing a newcomer lands
     * on, and `stable` must never see it. */
    const edge = read(".github/workflows/edge.yml");
    expect(edge).toContain("--prerelease");
    /* And it must clean up after itself, or the repository accumulates a
     * release and a tag per commit forever. */
    expect(edge).toContain("--cleanup-tag");
  });

  it("treats a beta tag as a pre-release everywhere a tag is published", () => {
    /* A beta (v1.23.0-beta.1) is for testers: the beta and early channels offer
     * it through the GitHub pre-release flag, npm keeps it off `latest`, and the
     * public web builds on itch.io and Pages stay on the last release. */
    const release = read(".github/workflows/release.yml");
    expect(release).toMatch(/0\.\*\|\*-\*\) prerelease=\(--prerelease\)/u);
    /* Pinned to where each guard sits, not just counted: the itch job's own
     * condition, and the step that dispatches Pages. Any lines between the
     * header and the `if:` must be comments or the job's name and needs. */
    const guard = String.raw`\s*if: \$\{\{ !contains\(github\.event\.inputs\.tag \|\| github\.ref_name, '-'\) \}\}`;
    expect(release).toMatch(new RegExp(String.raw`\n  itch:\n(?:    (?:#|name:|needs:)[^\n]*\n)*` + guard, "u"));
    expect(release).toMatch(new RegExp(String.raw`- name: Trigger Pages[^\n]*\n(?:\s*#[^\n]*\n)*` + guard, "u"));
    /* Pages also refuses a suffixed tag given to a manual run, not only a
     * release event's tag. */
    expect(read(".github/workflows/pages.yml")).toContain(
      "if: ${{ !contains(github.event.release.tag_name || github.event.inputs.tag, '-') }}",
    );
    const npm = read(".github/workflows/publish-npm.yml");
    expect(npm).toMatch(/\*-\*\) dist_tag=next/u);
    expect(npm).toContain('npm publish --access public --tag "$dist_tag"');
  });

  it("promises the player the same directory the swap script actually skips", () => {
    /*
     * The update screen tells the player their characters survive, and names the
     * folder. The swap script skips exactly the entries in PRESERVE. Those live
     * in different packages and the web one cannot import the desktop one - the
     * dependency runs the other way - so the string is written twice, and this is
     * the assertion that stops the copies drifting. A reassurance that names the
     * wrong folder is worse than none, because it is believed.
     */
    const preserved = /PRESERVE: readonly string\[\] = \[([^\]]*)\]/u
      .exec(read("packages/desktop/src/update-plan.ts"))?.[1];
    expect(preserved, "no PRESERVE list in update-plan.ts").toBeTruthy();
    const names = [...(preserved ?? "").matchAll(/"([^"]+)"/gu)].map((m) => m[1] ?? "");
    expect(names.length).toBeGreaterThan(0);
    const screen = read("packages/web/src/update-ui.ts");
    for (const name of names) {
      expect(screen, `the update screen never mentions ${name}`).toContain(name);
    }
  });

  it("keeps the download host check in the main process, not the renderer", () => {
    /* If this moved to the renderer it would be advice, not a gate. */
    expect(read("packages/desktop/src/updater.ts")).toContain("isAllowedAssetUrl");
    expect(read("packages/web/src/update.ts")).not.toContain("isAllowedAssetUrl");
  });
});

describe("every platform still produces something", () => {
  it("builds for all three", () => {
    expect(build.win?.target, "no Windows targets").toBeTruthy();
    expect(build.mac?.target, "no macOS targets").toBeTruthy();
    expect(build.linux?.target, "no Linux targets").toBeTruthy();
  });

  it("has a productName that is itself path-safe", () => {
    /* Windows and macOS artifact names come from this one, so the same class
     * of failure lands there if it ever grows a colon or a slash. */
    expect(SAFE_IN_A_PATH.test(build.productName)).toBe(true);
  });

  /**
   * NO COMPILED OUTPUT MAY SIT NEXT TO ITS SOURCE, and this is not tidiness.
   *
   * `update-plan.js`, `.js.map`, `.d.ts` and `.d.ts.map` were committed into
   * `src/` beside `update-plan.ts`. Everything imports the module as
   * `./update-plan.js` - which is what TypeScript's ESM output requires - so
   * esbuild resolved that specifier to the REAL FILE OF THAT NAME and bundled
   * the compiled copy into the app, while vitest resolved `./update-plan` to
   * the `.ts` and tested the other one. Two files, one tested, and the tested
   * one was not the one that shipped.
   *
   * It cost nothing for months because the two were committed together and
   * never drifted. It was found the first time somebody edited the `.ts`: the
   * change was correct, the tests went green, and the built app did not contain
   * it. A stale artifact is invisible until the moment it matters.
   */
  it("has no compiled artifact shadowing a TypeScript source", () => {
    const src = dirname(fileURLToPath(import.meta.url));
    const shadows = readdirSync(src)
      .filter((name) => /\.(js|jsx|d\.ts)(\.map)?$/u.test(name))
      .filter((name) => {
        const stem = name.replace(/\.(js|jsx|d\.ts)(\.map)?$/u, "");
        return existsSync(join(src, `${stem}.ts`));
      });
    expect(shadows, `these shadow a .ts and will be bundled instead of it`).toEqual([]);
  });
});
