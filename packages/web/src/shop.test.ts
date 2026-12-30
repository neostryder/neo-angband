import { afterEach, describe, expect, it, vi } from "vitest";
import { newGear, gearAdd, objectNew, TV, FEAT, ODESC, describeObject } from "@rpgm-tools/neo-angband-core";
import type { GameObject, ObjectKind, StartedGame, Store } from "@rpgm-tools/neo-angband-core";
import {
  findInven,
  sortStoreStock,
  wrapCssRuns,
  SEL_ORIGINAL,
  SEL_ROGUE,
  contextMenuPosition,
  paintContextMenu,
  runStore,
  truncateStoreItemName,
} from "./shop";
import { itemSelect } from "./overlay";
import { clearInputDoor, dispatchUiInput } from "./input-door";
import { resetRegionStack } from "./ui-stack";
import type { GridPointerInput, GridSurface } from "./term";

vi.mock("@rpgm-tools/neo-angband-core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rpgm-tools/neo-angband-core")>();
  return {
    ...actual,
    describeObject: vi.fn(
      (_state: unknown, obj: unknown) =>
        (obj as { fullDescription?: string }).fullDescription ?? "",
    ),
  };
});

function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

interface StoreTerm extends GridSurface, GridPointerInput {
  fireTap(col: number, row: number): void;
}

function storeTerm(): StoreTerm {
  let tap: ((cell: { col: number; row: number }) => void) | undefined;
  return {
    size: () => ({ cols: 80, rows: 24 }),
    invalidate: () => {},
    flush: () => {},
    clear: () => {},
    setCursor: () => {},
    hideCursor: () => {},
    put: () => {},
    print: () => {},
    eraseToEol: () => {},
    prt: () => {},
    onCellTap: (listener) => {
      tap = listener;
      return () => {
        if (tap === listener) tap = undefined;
      };
    },
    fireTap: (col, row) => tap?.({ col, row }),
  };
}

afterEach(() => {
  clearInputDoor();
  resetRegionStack();
  vi.mocked(describeObject).mockClear();
});

interface RecordingStoreTerm extends StoreTerm {
  rowZero(): readonly string[];
  listings(): readonly string[];
}

function recordingStoreTerm(): RecordingStoreTerm {
  const messages: string[] = [];
  const listings: string[] = [];
  const term = storeTerm();
  return {
    ...term,
    print: (x, y, text) => {
      if (x === 0 && y === 0) messages.push(text);
      if (x === 4 && y >= 4) listings.push(text);
    },
    rowZero: () => messages,
    listings: () => listings,
  };
}

function selectionStock(fullDescription: string, sval: number): GameObject {
  return {
    tval: TV.FOOD,
    sval,
    number: 1,
    weight: 10,
    kind: { base: { attr: "white" } },
    fullDescription,
  } as unknown as GameObject;
}

function selectionGame(): StartedGame {
  return {
    state: {
      gear: newGear(),
      actor: { player: { au: 0, lev: 1 }, combat: { ammoTval: 0 } },
      rng: { oneIn: () => true },
    },
    booted: { registries: { hints: [] } },
    price: () => 0,
    willBuy: () => true,
  } as unknown as StartedGame;
}

function dispatchStoreKey(key: string): void {
  dispatchUiInput({
    key: { key, modifiers: { ctrl: false, shift: false, alt: false, meta: false }, repeat: false },
  });
}

describe("store item-name truncation", () => {
  const name = "a very long store item name";

  it("keeps the faithful plain slice when the display seam is off", () => {
    expect(truncateStoreItemName(name, 12, false)).toBe(name.slice(0, 12));
  });

  it("marks an overlong name with an ASCII ellipsis when the display seam is on", () => {
    expect(truncateStoreItemName(name, 12, true)).toBe("a very lo...");
    expect(truncateStoreItemName("a short name", 20, true)).toBe("a short name");
  });

  it("keeps the faithful slice when the name column cannot fit an ellipsis", () => {
    expect(truncateStoreItemName(name, 1, true)).toBe(name.slice(0, 1));
    expect(truncateStoreItemName(name, 2, true)).toBe(name.slice(0, 2));
  });
});

describe("store selection description", () => {
  const store = (stock: GameObject[]): Store => ({
    feat: FEAT.STORE_GENERAL,
    stock,
    owner: { name: "Bilbo", maxCost: 5000 },
  }) as unknown as Store;
  const deps = {
    featureName: "General Store",
    rogueLike: false,
    examine: async () => {},
    sellPick: async () => ({ kind: "cancel" as const }),
  };

  it("leaves row 0 unchanged when the display seam is off", async () => {
    const host = recordingStoreTerm();
    const first = selectionStock("the complete first description", 1);
    const second = selectionStock("the complete second description", 2);
    const done = runStore(host, selectionGame(), store([first, second]), () => {}, {} as never, deps);

    await tick();
    dispatchStoreKey("ArrowDown");
    await tick();
    expect(host.rowZero()).toEqual([]);

    dispatchStoreKey("Escape");
    await done;
  });

  it("shows the selected full description and updates it as the cursor moves", async () => {
    const host = recordingStoreTerm();
    const game = selectionGame();
    const first = selectionStock("the complete first description", 1);
    const second = selectionStock("the complete second description", 2);
    const done = runStore(host, game, store([first, second]), () => {}, {} as never, {
      ...deps,
      storeSelectionDescription: true,
    });

    await tick();
    expect(host.rowZero()).toEqual(["the complete first description"]);
    expect(describeObject).toHaveBeenCalledWith(
      game.state,
      first,
      ODESC.PREFIX | ODESC.FULL | ODESC.STORE,
    );

    dispatchStoreKey("ArrowDown");
    await tick();
    expect(host.rowZero()).toEqual([
      "the complete first description",
      "the complete second description",
    ]);

    dispatchStoreKey("Escape");
    await done;
  });

  it("paints the discount inscription returned by its object description", async () => {
    const host = recordingStoreTerm();
    const item = selectionStock("a Long Sword {25% off}", 1);
    const done = runStore(host, selectionGame(), store([item]), () => {}, {} as never, deps);

    await tick();
    expect(host.listings()).toContain("a Long Sword {25% off}");

    dispatchStoreKey("Escape");
    await done;
  });

  it("opens the negotiation for a ware above the player's fixed-price budget", async () => {
    const host = recordingStoreTerm();
    const item = selectionStock("a ration of food", 1);
    item.number = 2;
    const shop = store([item]);
    const game = selectionGame();
    game.state.actor.player.au = 1;
    game.price = () => 25;
    game.negotiates = () => true;
    game.negotiateBuy = vi.fn(async () => ({ ok: true, price: 1, bought: item }));
    game.buy = vi.fn();
    const done = runStore(host, game, shop, () => {}, {} as never, deps);
    await tick();
    dispatchStoreKey("Enter");
    await tick();
    dispatchStoreKey("o");
    await tick();
    expect(game.negotiateBuy).toHaveBeenCalledExactlyOnceWith(shop, item, 1, expect.any(Function));
    expect(game.buy).not.toHaveBeenCalled();
    expect(host.rowZero()).toContain("You bought a ration of food for 1 gold.");

    game.negotiateBuy = () => new Promise((resolve) => {
      game.cancelNegotiation = () => resolve({ ok: false, failure: "negotiation-cancelled" });
    });
    dispatchStoreKey("Enter");
    await tick();
    dispatchStoreKey("o");
    await tick();
    dispatchStoreKey("Escape");
    await tick();
    dispatchStoreKey("Escape");
    await done;
  });

  it("opens the player's store prompt and submits a remembered price with R", async () => {
    const host = recordingStoreTerm();
    const item = selectionStock("a ration of food", 1);
    item.number = 2;
    const shop = store([item]);
    const game = selectionGame();
    game.state.actor.player.au = 100;
    game.negotiates = () => true;
    const offer = vi.fn();
    game.negotiateBuy = async (_store, _item, _quantity, ask) => {
      if (!ask) throw new Error("Expected a storefront prompt");
      const signal = new AbortController().signal;
      const base = {
        transactionId: 1, key: "stock", direction: "buy" as const, store: { feat: shop.feat, name: shop.featName },
        owner: { index: 0, name: "Shopkeeper", purse: 100 }, itemKey: "food", itemName: "Ration",
        quantity: 1, maxQuantity: 2, basePrice: 12, price: 12, maxPrice: 100, gold: 100, round: 0,
      };
      offer(await ask(base, 11, signal));
      offer(await ask({ ...base, price: 11, round: 1 }, undefined, signal));
      return { ok: true, price: 11, bought: item };
    };
    const done = runStore(host, game, shop, () => {}, {} as never, deps);
    await tick();
    dispatchStoreKey("Enter");
    await tick();
    dispatchStoreKey("o");
    await tick();
    dispatchStoreKey("R");
    await tick();
    dispatchStoreKey("Enter");
    await tick();
    expect(offer.mock.calls).toEqual([[11], ["accept"]]);
    expect(host.rowZero()).toContain("You bought a ration of food for 11 gold.");
    dispatchStoreKey("Escape");
    await done;
  });

  it("keeps a transaction or error message on row 0 until the next input clears it", async () => {
    const host = recordingStoreTerm();
    const item = selectionStock("the complete selected description", 1);
    const done = runStore(host, selectionGame(), store([item]), () => {}, {} as never, {
      ...deps,
      storeSelectionDescription: true,
      sellPick: async () => ({ kind: "empty" }),
    });

    await tick();
    dispatchStoreKey("s");
    await tick();
    expect(host.rowZero()).toEqual([
      "the complete selected description",
      "You have nothing that I want. ",
    ]);

    dispatchStoreKey("ArrowDown");
    await tick();
    expect(host.rowZero()).toEqual([
      "the complete selected description",
      "You have nothing that I want. ",
      "the complete selected description",
    ]);

    dispatchStoreKey("Escape");
    await done;
  });
});

describe("runStore sell picker surface", () => {
  it("passes the store's active terminal surface into the inventory picker", async () => {
    const host = storeTerm();
    let pickerHost: (GridSurface & GridPointerInput) | undefined;
    const store = {
      feat: FEAT.STORE_GENERAL,
      stock: [],
      owner: { name: "Bilbo", maxCost: 5000 },
    } as unknown as Store;
    let itemSelected = false;
    const game = {
      state: {
        gear: newGear(),
        actor: { player: { au: 0, lev: 1 }, combat: { ammoTval: 0 } },
        rng: { oneIn: () => true },
      },
      booted: { registries: { hints: [] } },
      price: () => 0,
      willBuy: () => true,
    } as unknown as StartedGame;
    const done = runStore(host, game, store, () => {}, {} as never, {
      featureName: "General Store",
      rogueLike: false,
      examine: async () => {},
      sellPick: async (term) => {
        pickerHost = term;
        const picked = await itemSelect(term, "Sell which item?", [
          { label: "Inven", items: [{ label: "a Potion of Cure Light Wounds", tag: "a" }] },
        ]);
        itemSelected = picked?.source === 0 && picked.index === 0;
        return { kind: "cancel" };
      },
    });

    dispatchUiInput({ key: { key: "s", modifiers: { ctrl: false, shift: false, alt: false, meta: false }, repeat: false } });
    await tick();
    expect(pickerHost).toBeDefined();
    expect(pickerHost).not.toBe(host);
    expect(pickerHost!.size()).toEqual(host.size());

    host.fireTap(0, 1);
    await tick();
    expect(itemSelected).toBe(true);

    dispatchUiInput({ key: { key: "Escape", modifiers: { ctrl: false, shift: false, alt: false, meta: false }, repeat: false } });
    await done;
  });
});

/**
 * find_inven (store.c L1515-1644): the count of a stackable equivalent already
 * carried in the pack, for the buy/take "(you have N)" prompt hint (gap 12.10).
 */
function mkObj(kind: ObjectKind, number: number, over: Partial<GameObject> = {}): GameObject {
  const o = objectNew(kind);
  o.tval = kind.tval;
  o.number = number;
  Object.assign(o, over);
  return o;
}

function gameWithPack(objs: GameObject[]): StartedGame {
  const gear = newGear();
  for (const o of objs) gear.pack.push(gearAdd(gear, o));
  return { state: { gear } } as unknown as StartedGame;
}

describe("findInven (store.c find_inven, gap 12.10)", () => {
  const potionKind = { tval: TV.POTION } as ObjectKind;
  const scrollKind = { tval: TV.SCROLL } as ObjectKind;
  const chestKind = { tval: TV.CHEST } as ObjectKind;
  const swordKind = { tval: TV.SWORD } as ObjectKind;

  it("sums the numbers of every matching-kind pack stack (kind-only tvals)", () => {
    const game = gameWithPack([mkObj(potionKind, 3), mkObj(potionKind, 2)]);
    expect(findInven(game, mkObj(potionKind, 1))).toBe(5);
  });

  it("ignores stacks of a different kind", () => {
    const game = gameWithPack([mkObj(potionKind, 3), mkObj(scrollKind, 9)]);
    expect(findInven(game, mkObj(potionKind, 1))).toBe(3);
  });

  it("returns 0 for chests (never stackable)", () => {
    const game = gameWithPack([mkObj(chestKind, 1)]);
    expect(findInven(game, mkObj(chestKind, 1))).toBe(0);
  });

  it("counts a wearable only when its bonuses match exactly", () => {
    const plus1 = mkObj(swordKind, 1, { toH: 1 });
    const plus0 = mkObj(swordKind, 1, { toH: 0 });
    const game = gameWithPack([plus1, plus0]);
    // A +0 probe matches only the +0 sword, not the +1 one.
    expect(findInven(game, mkObj(swordKind, 1, { toH: 0 }))).toBe(1);
  });

  it("returns 0 when nothing matches", () => {
    const game = gameWithPack([mkObj(scrollKind, 4)]);
    expect(findInven(game, mkObj(potionKind, 1))).toBe(0);
  });
});

/**
 * store_stock_list (store.c:779-808) display order: earlier_object in store mode
 * - decreasing tval, then increasing sval, then decreasing object_value. The
 * shell must apply this at display time (store_carry inserts unsorted), which is
 * what sortStoreStock does over the already-ported earlierObject comparator.
 */
describe("sortStoreStock (store_stock_list display order)", () => {
  function kind(tval: number, sval: number): ObjectKind {
    return { tval, sval } as ObjectKind;
  }
  function stockObj(tval: number, sval: number, value: number): GameObject {
    const o = objectNew(kind(tval, sval));
    o.tval = tval;
    o.sval = sval;
    (o as unknown as { _v: number })._v = value; // stashed for the price stub
    return o;
  }
  function storeWith(stock: GameObject[]): { game: StartedGame; store: Store } {
    const store = { feat: FEAT.STORE_GENERAL, stock } as unknown as Store;
    const game = {
      state: { gear: newGear(), actor: { combat: { ammoTval: 0 } } },
      // object_value proxy: the value stashed on the object.
      price: (_s: Store, o: GameObject) => (o as unknown as { _v: number })._v,
    } as unknown as StartedGame;
    return { game, store };
  }

  it("orders by decreasing tval, then increasing sval", () => {
    // Scrambled input; expect tval 6 before tval 4, and within a tval, sval asc.
    const a = stockObj(4, 2, 10);
    const b = stockObj(6, 5, 10);
    const c = stockObj(6, 1, 10);
    const { game, store } = storeWith([a, b, c]);
    const sorted = sortStoreStock(game, store);
    expect(sorted).toEqual([c, b, a]); // tval6/sval1, tval6/sval5, tval4/sval2
  });

  it("breaks equal tval+sval ties by decreasing value", () => {
    const cheap = stockObj(5, 3, 5);
    const dear = stockObj(5, 3, 99);
    const { game, store } = storeWith([cheap, dear]);
    expect(sortStoreStock(game, store)).toEqual([dear, cheap]);
  });
});

/**
 * The store selection strings must match store_menu_set_selections
 * (ui-store.c L797-806) verbatim, both keysets: they tag / pick stock rows and
 * are deliberately disjoint from the command keys (p/g/s/d/l/x/...), so a
 * selection letter can never fire a command. Verified live in-browser
 * (a,c,f,h,j,m,n,o,q,r,u,v on the General Store), pinned here against drift.
 */
describe("store selection strings (store_menu_set_selections)", () => {
  it("matches the original keyset string exactly", () => {
    expect(SEL_ORIGINAL).toBe("acfhjmnoqruvyzABDFGHJKLMNOPQRSTUVWXYZ");
  });
  it("matches the roguelike keyset string exactly", () => {
    expect(SEL_ROGUE).toBe("abcfmnoqrtuvyzABDFGHJKLMNOQRSUVWXYZ");
  });
  it("never intersects the store command keys (p/g/s/d/l/x and I)", () => {
    for (const sel of [SEL_ORIGINAL, SEL_ROGUE]) {
      for (const cmd of "pgsdlxI") expect(sel.includes(cmd)).toBe(false);
    }
  });
});

/**
 * store_display_help word-wraps the command legend (text_out) to the store
 * width, carrying each run's colour across the break. wrapCssRuns is that
 * wrapper; check it breaks on spaces, keeps colours, and never exceeds width.
 */
describe("wrapCssRuns (store help legend wrapping)", () => {
  it("wraps on spaces without exceeding the width", () => {
    const runs = [{ text: "one two three four five", color: "#fff" }];
    const lines = wrapCssRuns(runs, 9);
    for (const ln of lines) {
      const len = ln.reduce((n, r) => n + r.text.length, 0);
      expect(len).toBeLessThanOrEqual(9);
    }
    // Reassembling the lines yields the original words in order.
    expect(lines.map((ln) => ln.map((r) => r.text).join("")).join(" ")).toBe(
      "one two three four five",
    );
  });

  it("preserves per-run colours across a wrap boundary", () => {
    const runs = [
      { text: "green ", color: "#0f0" },
      { text: "white words here", color: "#fff" },
    ];
    const lines = wrapCssRuns(runs, 8);
    const flat = lines.flat();
    expect(flat.some((r) => r.color === "#0f0" && r.text.includes("green"))).toBe(true);
    expect(flat.some((r) => r.color === "#fff")).toBe(true);
  });
});

/**
 * A newline used to be wrapped as an ordinary character, and the terminal has no
 * glyph for U+000A, so it painted as a solid block. Third-party mod descriptions
 * contain real paragraph breaks, so this is player-visible input the wrapper does
 * not get to reject.
 */
describe("wrapCssRuns (newlines end lines instead of painting as blocks)", () => {
  it("turns a paragraph break into a blank line and emits no \\n anywhere", () => {
    const lines = wrapCssRuns(
      [{ text: "are not touched here.\n\nEnable it and you get", color: "#fff" }],
      40,
    );
    const texts = lines.map((ln) => ln.map((r) => r.text).join(""));
    for (const t of texts) expect(t).not.toContain("\n");
    expect(texts).toContain("");
    // The blank line sits between the two paragraphs, not at either end.
    const blank = texts.indexOf("");
    expect(blank).toBeGreaterThan(0);
    expect(blank).toBeLessThan(texts.length - 1);
    expect(texts[blank - 1]).toBe("are not touched here.");
    expect(texts[blank + 1]).toBe("Enable it and you get");
  });

  it("treats a single newline as a hard break with no blank line", () => {
    const lines = wrapCssRuns([{ text: "first\nsecond", color: "#fff" }], 40);
    expect(lines.map((ln) => ln.map((r) => r.text).join(""))).toEqual(["first", "second"]);
  });

  it("treats CRLF and a lone CR as the same break, leaving no stray \\r", () => {
    for (const eol of ["\r\n", "\r"]) {
      const lines = wrapCssRuns([{ text: `first${eol}second`, color: "#fff" }], 40);
      expect(lines.map((ln) => ln.map((r) => r.text).join(""))).toEqual(["first", "second"]);
    }
  });

  it("does not spend width on the newline, and still wraps each paragraph", () => {
    const lines = wrapCssRuns([{ text: "aaa bbb\nccc ddd", color: "#fff" }], 4);
    expect(lines.map((ln) => ln.map((r) => r.text).join(""))).toEqual([
      "aaa",
      "bbb",
      "ccc",
      "ddd",
    ]);
  });

  it("keeps each paragraph's colour when the break falls between runs", () => {
    const lines = wrapCssRuns(
      [
        { text: "green\n", color: "#0f0" },
        { text: "white", color: "#fff" },
      ],
      40,
    );
    expect(lines).toEqual([[{ text: "green", color: "#0f0" }], [{ text: "white", color: "#fff" }]]);
  });
});

/**
 * menu_dynamic_calc_location (ui-menu.c:1123-1148): context_menu_store_item's
 * own call (ui-store.c L1041) always passes mx=1, my=the selected stock row's
 * own screen row, so the popup opens beside the item it is for.
 */
describe("contextMenuPosition (menu_dynamic_calc_location, ui-menu.c:1123-1148)", () => {
  it("opens one column right and one row below (mx, my) when there is room", () => {
    expect(contextMenuPosition(1, 10, 80, 24, 10, 3)).toEqual({ col: 2, row: 11 });
  });

  it("pins to the bottom of the screen instead of running off it", () => {
    expect(contextMenuPosition(1, 21, 80, 24, 10, 3)).toEqual({ col: 2, row: 20 });
  });

  it("moves to the top-right corner when there is no room above either", () => {
    expect(contextMenuPosition(1, 2, 80, 5, 10, 3)).toEqual({ col: 69, row: 1 });
  });

  it("pulls the box left of the right edge instead of running past it", () => {
    expect(contextMenuPosition(15, 5, 20, 24, 10, 3)).toEqual({ col: 9, row: 6 });
  });

  it("never returns a negative column or row, even for a box wider than the screen", () => {
    expect(contextMenuPosition(1, 5, 5, 24, 10, 3)).toEqual({ col: 0, row: 6 });
  });
});

/**
 * #128: itemContext used to print its labels with bare term.print() calls and
 * no backdrop, so whatever the stock list had already painted on those same
 * rows - an item's name, weight, price - kept showing through past the
 * label's own length, making the popup unreadable. paintContextMenu's
 * blank-then-print must leave nothing of that behind within the popup's own
 * footprint.
 */
describe("paintContextMenu (context_menu_store_item's backdrop, #128)", () => {
  function fakeGrid(cols: number, rows: number): {
    cells: string[][];
    print: (x: number, y: number, text: string, fg?: string, bg?: string) => void;
  } {
    const cells: string[][] = Array.from({ length: rows }, () => Array(cols).fill(" "));
    return {
      cells,
      print(x, y, text) {
        for (let i = 0; i < text.length; i++) {
          const cx = x + i;
          if (cx >= 0 && cx < cols && y >= 0 && y < rows) cells[y]![cx] = text[i]!;
        }
      },
    };
  }

  it("erases the stock row's leftover text behind and around each label", () => {
    const grid = fakeGrid(40, 10);
    // Simulate paint() having already drawn stock rows across the rows the
    // popup is about to occupy - a name, then weight and price further right,
    // exactly what store_display_entry / paint() draws on those rows.
    grid.print(0, 4, "c) A Longsword (+0,+0)      3.2 lb   45 gold");
    grid.print(0, 5, "d) A Potion of Cure Light Wounds     1 gold");

    const entries = [
      { key: "l", label: "Examine" },
      { key: "p", label: "Buy" },
    ];
    const boxCol = 2;
    const boxRow = 4;
    const boxWidth = Math.max(...entries.map((e) => e.label.length)) + 3 + 2;
    paintContextMenu(grid, entries, boxCol, boxRow, boxWidth, 0);

    for (let e = 0; e < entries.length; e++) {
      const row = grid.cells[boxRow + e]!.join("");
      const label = `${entries[e]!.key}) ${entries[e]!.label}`;
      // The label itself prints exactly as expected...
      expect(row.slice(boxCol, boxCol + label.length)).toBe(label);
      // ...and nothing of the old stock row survives behind or past it,
      // anywhere within the popup's own width - the bug this regresses.
      const afterLabel = row.slice(boxCol + label.length, boxCol + boxWidth);
      expect(afterLabel.trim()).toBe("");
      const leftMargin = row.slice(Math.max(0, boxCol - 1), boxCol);
      expect(leftMargin.trim()).toBe("");
    }
  });
});

/**
 * The missing-mod stash view's home entry point (issue 76): a follow-up to
 * the per-item delete added in 3ade020f9. The stash screen itself lives in
 * mod-orphans.ts and is exercised there; this only has to prove shop.ts's own
 * wiring - the 'k' key and its help-legend row are gated on `deps.viewStash`
 * and, live, on `hasItems()`, and neither one ever reads or writes
 * `store.stock`, which is the home's own inventory and slot count.
 */
describe("the missing-mod stash entry point inside the home (issue 76)", () => {
  function homeStore(stock: GameObject[] = []): Store {
    return {
      feat: FEAT.HOME,
      stock,
      owner: { name: "", maxCost: 0 },
    } as unknown as Store;
  }

  const baseDeps = {
    featureName: "Your Home",
    rogueLike: false,
    examine: async () => {},
    sellPick: async () => ({ kind: "cancel" as const }),
  };

  function allPrintsTerm(): StoreTerm & { texts: () => readonly string[] } {
    const texts: string[] = [];
    const term = storeTerm();
    return {
      ...term,
      print: (_x, _y, text) => {
        texts.push(text);
      },
      texts: () => texts,
    };
  }

  it("opens the stash view when 'k' is pressed and something is stashed", async () => {
    const host = storeTerm();
    let opened = 0;
    const done = runStore(host, selectionGame(), homeStore(), () => {}, {} as never, {
      ...baseDeps,
      viewStash: {
        hasItems: () => true,
        open: async () => {
          opened++;
        },
      },
    });

    await tick();
    dispatchStoreKey("k");
    await tick();
    expect(opened).toBe(1);

    dispatchStoreKey("Escape");
    await done;
  });

  it("does nothing when 'k' is pressed and the stash is empty", async () => {
    const host = storeTerm();
    let opened = 0;
    const done = runStore(host, selectionGame(), homeStore(), () => {}, {} as never, {
      ...baseDeps,
      viewStash: {
        hasItems: () => false,
        open: async () => {
          opened++;
        },
      },
    });

    await tick();
    dispatchStoreKey("k");
    await tick();
    expect(opened).toBe(0);

    dispatchStoreKey("Escape");
    await done;
  });

  it("does nothing in an ordinary store, even if viewStash were somehow supplied", async () => {
    const host = storeTerm();
    let opened = 0;
    const ordinaryStore = {
      feat: FEAT.STORE_GENERAL,
      stock: [],
      owner: { name: "Bilbo", maxCost: 5000 },
    } as unknown as Store;
    const done = runStore(host, selectionGame(), ordinaryStore, () => {}, {} as never, {
      ...baseDeps,
      featureName: "General Store",
      viewStash: {
        hasItems: () => true,
        open: async () => {
          opened++;
        },
      },
    });

    await tick();
    dispatchStoreKey("k");
    await tick();
    expect(opened).toBe(0);

    dispatchStoreKey("Escape");
    await done;
  });

  it("never reads or writes the home's own stock - no slot is added or removed", async () => {
    const host = storeTerm();
    const stock: GameObject[] = [selectionStock("a Torch", 1)];
    const store = homeStore(stock);
    const done = runStore(host, selectionGame(), store, () => {}, {} as never, {
      ...baseDeps,
      viewStash: { hasItems: () => true, open: async () => {} },
    });

    await tick();
    dispatchStoreKey("k");
    await tick();
    // Same array, same length: opening the stash neither added a home entry
    // nor consumed a home storage slot.
    expect(store.stock).toBe(stock);
    expect(store.stock.length).toBe(1);

    dispatchStoreKey("Escape");
    await done;
  });

  it("mentions the key in the help legend only while the home has something stashed", async () => {
    const withStash = allPrintsTerm();
    const doneWith = runStore(withStash, selectionGame(), homeStore(), () => {}, {} as never, {
      ...baseDeps,
      viewStash: { hasItems: () => true, open: async () => {} },
    });
    await tick();
    dispatchStoreKey("?");
    await tick();
    expect(withStash.texts().join("")).toContain("set aside");
    dispatchStoreKey("Escape");
    await doneWith;

    const withoutStash = allPrintsTerm();
    const doneWithout = runStore(withoutStash, selectionGame(), homeStore(), () => {}, {} as never, {
      ...baseDeps,
      viewStash: { hasItems: () => false, open: async () => {} },
    });
    await tick();
    dispatchStoreKey("?");
    await tick();
    expect(withoutStash.texts().join("")).not.toContain("set aside");
    dispatchStoreKey("Escape");
    await doneWithout;
  });
});
