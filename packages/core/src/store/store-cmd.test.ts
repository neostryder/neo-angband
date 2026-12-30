import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Api2StoreNegotiationHandler, Api2StoreQuote } from "@rpgm-tools/neo-angband-mod-sdk";
import { FEAT, TV } from "../generated/index.js";
import type { PlayerCommand } from "../game/context.js";
import { gearAdd, objectCopyAmt } from "../game/gear.js";
import { runGameLoop } from "../game/loop.js";
import type { GamePack } from "../session/game.js";
import { saveGame, startGame } from "../session/game.js";
import type { Store } from "./store.js";
import {
  enterStoreGuard,
  installStoreCommands,
  storeBuyGuard,
  storeRetrieveGuard,
  storeSellGuard,
  storeStashGuard,
} from "./store-cmd.js";

/** Only `feat` is read by the guards. */
function storeWithFeat(feat: number): Store {
  return { feat } as unknown as Store;
}

const HOME = storeWithFeat(FEAT.HOME);
const SHOP = storeWithFeat(FEAT.STORE_ARMOR);

describe("the store commands' entry guards (store.c / ui-store.c)", () => {
  it("do_cmd_buy refuses outside a store (store.c:1667-1670)", () => {
    expect(storeBuyGuard(null)).toBe(
      "You cannot purchase items when not in a store.",
    );
    expect(storeBuyGuard(SHOP)).toBeNull();
    /* The Home is a store for do_cmd_buy's purposes; do_cmd_retrieve is the
     * Home's own command and has its own guard below. */
    expect(storeBuyGuard(HOME)).toBeNull();
  });

  it("do_cmd_retrieve is SILENT with no store, and speaks in the wrong one (store.c:1793-1800)", () => {
    /* store.c:1794 is a bare `if (!store) return;` - no message. Collapsing
     * that into the wrong-store branch would invent a line upstream never says. */
    expect(storeRetrieveGuard(null)).toBeNull();
    expect(storeRetrieveGuard(SHOP)).toBe("You are not currently at home.");
    expect(storeRetrieveGuard(HOME)).toBeNull();
  });

  it("do_cmd_sell refuses outside a store (store.c:1902-1905)", () => {
    expect(storeSellGuard(null)).toBe(
      "You cannot sell items when not in a store.",
    );
    expect(storeSellGuard(SHOP)).toBeNull();
    expect(storeSellGuard(HOME)).toBeNull();
  });

  it("do_cmd_stash speaks for BOTH no store and the wrong store (store.c:2031-2034)", () => {
    /* Unlike retrieve, the condition here is `!store || feat != FEAT_HOME`, so
     * the null case DOES get the message. */
    expect(storeStashGuard(null)).toBe("You are not in your home.");
    expect(storeStashGuard(SHOP)).toBe("You are not in your home.");
    expect(storeStashGuard(HOME)).toBeNull();
  });

  it("enter_store refuses a grid with no store (ui-store.c:1257-1262)", () => {
    expect(enterStoreGuard(null)).toBe("You see no store here.");
    expect(enterStoreGuard(SHOP)).toBeNull();
    expect(enterStoreGuard(HOME)).toBeNull();
  });
});

/* ------------------------------------------------------------------ *
 * shop-buy / shop-sell / shop-exit, through the SAME command path an
 * agent controller drives (docs/PLANNED.md, "An agent cannot trade").
 * A real startGame town, a real command queue, runGameLoop.
 * ------------------------------------------------------------------ */

function loadJson<T>(name: string): T {
  return JSON.parse(
    readFileSync(
      new URL(`../../../content/pack/${name}.json`, import.meta.url),
      "utf8",
    ),
  ) as T;
}
function loadRecords<T>(name: string): T[] {
  return loadJson<{ records: T[] }>(name).records;
}

const pack: GamePack = {
  constants: loadJson("constants"),
  terrain: loadRecords("terrain"),
  roomTemplates: loadRecords("room_template"),
  vaults: loadRecords("vault"),
  dungeonProfiles: loadRecords("dungeon_profile"),
  projection: loadRecords("projection"),
  trap: loadRecords("trap"),
  names: loadRecords("names"),
  quest: loadRecords("quest"),
  store: loadRecords("store"),
  obj: {
    objectBase: loadJson("object_base"),
    object: loadJson("object"),
    egoItem: loadJson("ego_item"),
    artifact: loadJson("artifact"),
    curse: loadJson("curse"),
    brand: loadJson("brand"),
    slay: loadJson("slay"),
    activation: loadJson("activation"),
    objectProperty: loadJson("object_property"),
    flavor: loadJson("flavor"),
  } as GamePack["obj"],
  mon: {
    pain: loadRecords("pain"),
    blowMethods: loadRecords("blow_methods"),
    blowEffects: loadRecords("blow_effects"),
    monsterSpells: loadRecords("monster_spell"),
    monsterBases: loadRecords("monster_base"),
    monsters: loadRecords("monster"),
    summons: loadRecords("summon"),
    pits: loadRecords("pit"),
  },
  player: {
    races: loadRecords("p_race"),
    classes: loadRecords("class"),
    properties: loadRecords("player_property"),
    timed: loadRecords("player_timed"),
    shapes: loadRecords("shape"),
    bodies: loadRecords("body"),
    history: loadRecords("history"),
    realms: loadRecords("realm"),
  },
};

/** Run one queued command through the same registry the agent facade builds
 * commands for (game/loop.ts runGameLoop -> ActionRegistry, exactly the path
 * `state.nextCommand` feeds during real play or an installed controller). */
function runCommand(
  game: ReturnType<typeof startGame>,
  cmd: PlayerCommand,
): void {
  let delivered = false;
  game.state.nextCommand = (): PlayerCommand | null => {
    if (delivered) return null;
    delivered = true;
    return cmd;
  };
  runGameLoop(game.state, game.registry);
}

describe("shop-buy / shop-sell / shop-exit reach a real handler (docs/PLANNED.md)", () => {
  /** A fresh town game standing on the General Store's entrance. */
  function townOnGeneralStore(
    seed: number,
    optionOverrides?: Record<string, boolean>,
  ) {
    const game = startGame(pack, {
      seed,
      depth: 0,
      ...(optionOverrides ? { optionOverrides } : {}),
    });
    const state = game.state;
    const messages: string[] = [];
    state.msg = (text: string): void => {
      messages.push(text);
    };
    const general = state.stores!.find((s) => s.feat === FEAT.STORE_GENERAL)!;
    expect(general).toBeDefined();
    /* Stamp the entrance under the player, exactly as save.test.ts stamps
     * FEAT.MORE under the player to test a different grid-read command. */
    state.chunk.setFeat(state.actor.grid, general.feat);
    return { game, state, messages, general };
  }

  /** Total count of tval FOOD across the player's pack (may span stacks). */
  function foodCount(state: ReturnType<typeof townOnGeneralStore>["state"]): number {
    let n = 0;
    for (const handle of state.gear.pack) {
      const obj = state.gear.store.get(handle);
      if (obj?.tval === TV.FOOD) n += obj.number;
    }
    return n;
  }

  it("shop-buy resolves a stock index into a real storeBuy, through the registry", () => {
    const { game, state, messages, general } = townOnGeneralStore(4300);
    /* The General Store's `always:` table guarantees a Ration of Food. The
     * starting kit already carries some, so the purchase may MERGE into the
     * existing stack rather than opening a new pack slot - assert on the
     * total count, not the slot count. */
    const index = general.stock.findIndex((o) => o.tval === TV.FOOD);
    expect(index).toBeGreaterThanOrEqual(0);

    const goldBefore = state.actor.player.au;
    const foodBefore = foodCount(state);

    runCommand(game, { code: "shop-buy", args: { index, quantity: 1 } });

    expect(state.actor.player.au).toBeLessThan(goldBefore);
    expect(foodCount(state)).toBe(foodBefore + 1);
    expect(messages.some((m) => m.startsWith("You bought"))).toBe(true);
  });

  it("shop-sell resolves a gear handle into a real storeSell, through the registry", () => {
    const { game, state, messages, general } = townOnGeneralStore(4301, {
      birth_no_selling: true,
    });
    const index = general.stock.findIndex((o) => o.tval === TV.FOOD);
    const foodBefore = foodCount(state);
    runCommand(game, { code: "shop-buy", args: { index, quantity: 1 } });
    expect(foodCount(state)).toBe(foodBefore + 1);
    const handle = state.gear.pack.find(
      (h) => state.gear.store.get(h)?.tval === TV.FOOD,
    )!;
    expect(handle).toBeDefined();

    /* birth_no_selling on (opted in here; core's own default is now off, see
     * docs/PARITY.md): a game with the option enabled has shops paying
     * nothing for a sale, so the item is still taken (do_cmd_sell
     * L1966-1969) but no gold changes hands - "You had ..." rather than
     * "You sold ... for N gold." */
    expect(state.options?.get("birth_no_selling")).toBe(true);
    const goldAfterBuy = state.actor.player.au;
    runCommand(game, { code: "shop-sell", args: { handle, quantity: 1 } });

    expect(state.actor.player.au).toBe(goldAfterBuy);
    expect(foodCount(state)).toBe(foodBefore);
    expect(messages.some((m) => m.startsWith("You had"))).toBe(true);
  });

  it("shop-sell pays real gold with birth_no_selling off", () => {
    const game = startGame(pack, {
      seed: 4304,
      depth: 0,
      optionOverrides: { birth_no_selling: false },
    });
    const state = game.state;
    const messages: string[] = [];
    state.msg = (text: string): void => {
      messages.push(text);
    };
    const general = state.stores!.find((s) => s.feat === FEAT.STORE_GENERAL)!;
    state.chunk.setFeat(state.actor.grid, general.feat);
    expect(state.options?.get("birth_no_selling")).toBe(false);

    const index = general.stock.findIndex((o) => o.tval === TV.FOOD);
    runCommand(game, { code: "shop-buy", args: { index, quantity: 1 } });
    const handle = state.gear.pack.find(
      (h) => state.gear.store.get(h)?.tval === TV.FOOD,
    )!;
    expect(handle).toBeDefined();

    const goldAfterBuy = state.actor.player.au;
    runCommand(game, { code: "shop-sell", args: { handle, quantity: 1 } });

    expect(state.actor.player.au).toBeGreaterThan(goldAfterBuy);
    expect(messages.some((m) => m.startsWith("You sold"))).toBe(true);
  });

  it("shop-exit is a real, no-energy handler (not a silent drop)", () => {
    const { game, state } = townOnGeneralStore(4302);
    const turnBefore = state.turn;
    expect(() => runCommand(game, { code: "shop-exit" })).not.toThrow();
    /* A store command spends no game turn, exactly like a real leave-store. */
    expect(state.turn).toBe(turnBefore);
  });

  it("shop-buy off a store tile refuses through the SAME re-resolved guard do_cmd_buy runs", () => {
    const { game, state, messages, general } = townOnGeneralStore(4303);
    /* Step off the shop's entrance: store_at now resolves to null. */
    state.chunk.setFeat(state.actor.grid, FEAT.FLOOR);
    const index = general.stock.findIndex((o) => o.tval === TV.FOOD);
    const goldBefore = state.actor.player.au;

    runCommand(game, { code: "shop-buy", args: { index, quantity: 1 } });

    expect(state.actor.player.au).toBe(goldBefore);
    expect(messages).toContain("You cannot purchase items when not in a store.");
  });

  it("commits the active quote after a quantity change and a counter", async () => {
    const { game, state, general, messages } = townOnGeneralStore(4300);
    const index = general.stock.findIndex((obj) => obj.kind.name === "& Ration~ of Food");
    expect(index).toBeGreaterThanOrEqual(0);
    const obj = general.stock[index]!;
    const gold = state.actor.player.au;
    const food = foodCount(state);
    const quotes: Api2StoreQuote[] = [];
    const policy: Api2StoreNegotiationHandler = {
      quote: (quote) => {
        quotes.push(quote);
        if (quote.round === 0) return { kind: "quantity", quantity: 2 };
        if (quote.round === 1) return { kind: "counter", price: 1 };
        return { kind: "accept" };
      },
      settled: vi.fn(),
    };
    state.storeBehaviour!.registerNegotiation(() => policy);

    runCommand(game, { code: "shop-buy", args: { index, quantity: 1 } });
    await vi.waitFor(() => expect(messages.some((m) => m.endsWith("for 1 gold."))).toBe(true));
    expect(quotes).toHaveLength(3);
    expect(quotes[0]).toMatchObject({
      itemKey: "food--ration-of-food", direction: "buy", quantity: 1,
      maxQuantity: obj.number, basePrice: game.price(general, obj, false, 1),
      gold, store: { feat: general.feat }, owner: { purse: general.owner.maxCost },
    });
    expect(quotes[1]).toMatchObject({ quantity: 2, transactionId: quotes[0]!.transactionId });
    expect(quotes[1]!.key).not.toBe(quotes[0]!.key);
    expect(quotes[2]).toMatchObject({ quantity: 2, price: 1, key: quotes[1]!.key });
    expect(policy.settled).toHaveBeenCalledExactlyOnceWith({ kind: "committed", quote: quotes[2] });
    expect(state.actor.player.au).toBe(gold - 1);
    expect(foodCount(state)).toBe(food + 2);

    await game.negotiateBuy(general, obj, 2);
    expect(quotes[3]!.key).toBe(quotes[2]!.key);
    expect(quotes[3]!.transactionId).not.toBe(quotes[2]!.transactionId);
  });

  it("cancels malformed, out-of-range, or withdrawn decisions without changing the save", async () => {
    const { game, state, general } = townOnGeneralStore(4300);
    const obj = general.stock.find((item) => item.tval === TV.FOOD)!;
    const before = JSON.stringify(saveGame(game));
    const decisions = [
      null, [], { kind: "offer", price: 1 }, { kind: "accept", price: 1 },
      { kind: "accept", extra: undefined }, { kind: "counter", price: "1" },
      { kind: "counter", price: -1 }, { kind: "counter", price: Number.NaN },
      { kind: "counter", price: Number.MAX_SAFE_INTEGER + 1 },
      { kind: "quantity", quantity: 0 }, { kind: "quantity", quantity: 1.5 },
      { kind: "quantity", quantity: obj.number + 1 }, { kind: "cancel" },
    ];
    for (const decision of decisions) {
      const settled = vi.fn();
      const policy = { quote: () => decision, settled };
      state.storeBehaviour!.registerNegotiation(() => policy);
      expect(await game.negotiateBuy(general, obj, 1)).toEqual({
        ok: false, failure: decision && "kind" in decision && decision.kind === "cancel"
          ? "negotiation-cancelled" : "negotiation-invalid",
      });
      expect(settled).toHaveBeenCalledExactlyOnceWith({ kind: "cancelled", transactionId: expect.any(Number) });
    }
    expect(JSON.stringify(saveGame(game))).toBe(before);
  });

  it("asks only the active storefront and sends its offer back before the trade", async () => {
    const { game, state, general } = townOnGeneralStore(4300);
    const obj = general.stock.find((item) => item.tval === TV.FOOD)!;
    const gold = state.actor.player.au;
    const quote = vi.fn((current: Api2StoreQuote) => {
      if (!current.interactive) return { kind: "prompt" };
      if (current.round === 0) return { kind: "prompt", rememberedOffer: 1 };
      if (current.round === 1) return { kind: "counter", price: current.playerOffer };
      return { kind: "prompt" };
    });
    const settled = vi.fn();
    const ask = vi.fn(async (current: Api2StoreQuote, _remembered: number | undefined, signal: AbortSignal) => {
      expect(signal.aborted).toBe(false);
      return current.round === 0 ? 1 : "accept" as const;
    });
    const policy = { quote, settled };
    state.storeBehaviour!.registerNegotiation(() => policy);

    expect(await game.negotiateBuy(general, obj, 1)).toEqual({ ok: false, failure: "negotiation-invalid" });
    expect(state.actor.player.au).toBe(gold);
    expect(await game.negotiateBuy(general, obj, 1, ask)).toMatchObject({ ok: true, price: 1 });
    expect(ask).toHaveBeenNthCalledWith(1, expect.objectContaining({ interactive: true, quantity: 1 }), 1, expect.any(AbortSignal));
    expect(quote).toHaveBeenNthCalledWith(3, expect.objectContaining({ playerOffer: 1, interactive: true }));
    expect(ask).toHaveBeenNthCalledWith(2, expect.objectContaining({ price: 1 }), undefined, expect.any(AbortSignal));
    expect(settled).toHaveBeenLastCalledWith({ kind: "committed", quote: expect.objectContaining({ price: 1 }) });
    expect(state.actor.player.au).toBe(gold - 1);
  });

  it("closes an active bargaining prompt without spending gold", async () => {
    const { game, state, general } = townOnGeneralStore(4300);
    const obj = general.stock.find((item) => item.tval === TV.FOOD)!;
    const gold = state.actor.player.au;
    const settled = vi.fn();
    const closed = vi.fn();
    const ask = vi.fn(async (_quote: Api2StoreQuote, _remembered: number | undefined, signal: AbortSignal) => {
      return new Promise<"cancel">((resolve) => signal.addEventListener("abort", () => {
        closed();
        resolve("cancel");
      }, { once: true }));
    });
    const policy = { quote: () => ({ kind: "prompt" }), settled };
    state.storeBehaviour!.registerNegotiation(() => policy);
    const pending = game.negotiateBuy(general, obj, 1, ask);
    await vi.waitFor(() => expect(ask).toHaveBeenCalledOnce());
    game.cancelNegotiation();
    expect(await pending).toMatchObject({ ok: false, failure: "negotiation-cancelled" });
    expect(closed).toHaveBeenCalledOnce();
    expect(settled).toHaveBeenCalledExactlyOnceWith({ kind: "cancelled", transactionId: expect.any(Number) });
    expect(state.actor.player.au).toBe(gold);
  });

  it("rechecks live funds before accepting and limits the store's offer to the purse", async () => {
    const { game, state, general } = townOnGeneralStore(4300, { birth_no_selling: false });
    const obj = general.stock.find((item) => item.tval === TV.FOOD)!;
    const count = foodCount(state);
    const policy: Api2StoreNegotiationHandler = {
      quote: (quote) => {
        expect(quote.gold).toBeGreaterThan(0);
        state.actor.player.au = 0;
        return { kind: "accept" };
      },
      settled: vi.fn(),
    };
    state.storeBehaviour!.registerNegotiation(() => policy);
    expect(await game.negotiateBuy(general, obj, 1)).toEqual({ ok: false, failure: "cannot-afford" });
    expect(foodCount(state)).toBe(count);

    const handle = state.gear.pack.find((h) => state.gear.store.get(h)?.tval === TV.FOOD)!;
    const purse = general.owner.maxCost;
    policy.quote = (quote) => {
      expect(quote).toMatchObject({ direction: "sell", maxPrice: purse });
      return { kind: "counter", price: purse + 1 };
    };
    expect(await game.negotiateSell(general, handle, 1)).toEqual({ ok: false, failure: "negotiation-invalid" });
    expect(state.actor.player.au).toBe(0);
    expect(foodCount(state)).toBe(count);

    policy.quote = (quote) => quote.round === 0 ? { kind: "counter", price: purse } : { kind: "accept" };
    expect(await game.negotiateSell(general, handle, 1)).toMatchObject({ ok: true, price: purse });
    expect(state.actor.player.au).toBe(purse);
    expect(foodCount(state)).toBe(count - 1);
  });

  it("rejects stale stock and prevents a late response from completing a closed trade", async () => {
    const { game, state, general } = townOnGeneralStore(4300);
    const obj = general.stock.find((item) => item.tval === TV.FOOD)!;
    const gold = state.actor.player.au;
    let resolve!: (decision: { kind: "accept" }) => void;
    const promise = new Promise<{ kind: "accept" }>((accept) => { resolve = accept; });
    const policy: Api2StoreNegotiationHandler = { quote: () => promise, settled: vi.fn() };
    state.storeBehaviour!.registerNegotiation(() => policy);
    const closed = game.negotiateBuy(general, obj, 1);
    expect(await game.negotiateBuy(general, obj, 1)).toMatchObject({ failure: "negotiation-cancelled" });
    runCommand(game, { code: "shop-exit" });
    expect(await closed).toMatchObject({ failure: "negotiation-cancelled" });

    const pending = game.negotiateBuy(general, obj, 1);
    general.stock.splice(general.stock.indexOf(obj), 1);
    resolve({ kind: "accept" });
    expect(await pending).toMatchObject({ failure: "negotiation-cancelled" });
    expect(state.actor.player.au).toBe(gold);
    expect(policy.settled).toHaveBeenCalledTimes(2);
  });

  it("keeps fixed-price saves and random draws byte for byte without a policy", () => {
    const first = townOnGeneralStore(4300);
    const second = townOnGeneralStore(4300);
    const index = first.general.stock.findIndex((item) => item.tval === TV.FOOD);
    installStoreCommands(first.game.registry, { buy: first.game.buy, sell: first.game.sell });
    expect(first.game.negotiateBuy(first.general, first.general.stock[index]!, 1)).toBeNull();
    for (const { game } of [first, second]) runCommand(game, { code: "shop-buy", args: { index, quantity: 1 } });
    const handle = first.state.gear.pack.find((h) => first.state.gear.store.get(h)?.tval === TV.FOOD)!;
    for (const { game } of [first, second]) runCommand(game, { code: "shop-sell", args: { handle, quantity: 1 } });
    expect(first.messages).toEqual(second.messages);
    expect(JSON.stringify(saveGame(second.game))).toBe(JSON.stringify(saveGame(first.game)));
    expect(second.state.rng.randint0(10_000)).toBe(first.state.rng.randint0(10_000));
  });

  it("uses a known identity instead of exposing an unaware kind on a sale", async () => {
    const { game, state } = townOnGeneralStore(4300, { birth_no_selling: false });
    const store = state.stores!.find((shop) => shop.feat === FEAT.STORE_ALCHEMY)!;
    state.chunk.setFeat(state.actor.grid, store.feat);
    const stock = store.stock.find((obj) => obj.tval === TV.POTION && !game.flavor.isAware(obj.kind))!;
    expect(stock).toBeDefined();
    const obj = objectCopyAmt(stock, 1);
    const handle = gearAdd(state.gear, obj);
    const quote = vi.fn((offer: Api2StoreQuote) => {
      expect(offer.direction).toBe("sell");
      return { kind: "cancel" };
    });
    const policy = { quote };
    state.storeBehaviour!.registerNegotiation(() => policy);

    await game.negotiateSell(store, handle, 1);
    await game.negotiateSell(store, handle, 1);
    const first: Api2StoreQuote = quote.mock.calls[0]![0];
    const second: Api2StoreQuote = quote.mock.calls[1]![0];
    expect(first.itemKey).toBeNull();
    expect(first.itemName).not.toContain(obj.kind.name);
    expect(first.key).toBe(second.key);
    expect(JSON.stringify(first)).not.toContain(obj.kind.name);
    expect(first.transactionId).not.toBe(second.transactionId);
  });
});
