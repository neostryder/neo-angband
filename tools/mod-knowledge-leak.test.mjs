import { describe, expect, it } from "vitest";
import {
  checkKnowledgeProducers,
  createKnowledgeFixture,
  findKnowledgeLeaks,
} from "./mod-knowledge-leak.mjs";

describe("unidentified-item knowledge rule", () => {
  it("uses Core's unaware flavored description and known object fields", async () => {
    const { known, hidden, item } = await createKnowledgeFixture();
    expect(known).toMatchObject({ aware: false, runes: [], curses: [], pval: 0 });
    expect(known.flavor).not.toBe("");
    expect(known.name).toContain(known.flavor);
    expect(known.modifiers.every((value) => value === 0)).toBe(true);
    expect(item.pval).toBe(hidden.modifiers.find(({ name }) => name === "pval").value);
    expect(hidden.runes).toContain("free action");
    expect(hidden.curses).toContain("teleportation");
    expect(findKnowledgeLeaks([known.name, "The mousetrap costs 137 gold."], hidden)).toEqual([]);
  });

  it("finds rune, curse, true flavor, modifier value, and sign-only leaks", async () => {
    const { hidden } = await createKnowledgeFixture();
    const leaks = findKnowledgeLeaks([
      "Grants FREE ACTION.",
      "Curse: teleportation.",
      "A Ring of THE MOUSE.",
      "Modifiers: <-13>.",
      "The display shows 37.",
      "Modifier: (-?).",
      "pval: +.",
    ], hidden);
    expect(leaks).toEqual([
      { index: 0, kind: "rune", value: "free action" },
      { index: 1, kind: "curse", value: "teleportation" },
      { index: 2, kind: "flavor", value: "the Mouse" },
      { index: 3, kind: "modifier", value: "speed -13" },
      { index: 4, kind: "modifier", value: "pval +37" },
      { index: 5, kind: "modifier", value: "speed -13" },
      { index: 6, kind: "modifier", value: "pval +37" },
    ]);
  });

  it("gives synchronous and asynchronous producers fresh fixture state", async () => {
    const findings = await checkKnowledgeProducers({
      clean: ({ known, item }) => {
        item.kind.name = "different kind";
        return known.name;
      },
      leak: async ({ known, item }) => [known.name, item.kind.name],
    });
    expect(findings).toEqual([{ producer: "leak", index: 1, kind: "flavor", value: "the Mouse" }]);
    await expect(checkKnowledgeProducers({})).rejects.toThrow(/at least one/u);
    await expect(checkKnowledgeProducers({ bad: () => 9 })).rejects.toThrow(/array of strings/u);
  });
});
