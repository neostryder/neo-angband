import { recordKey, type Api2StoreQuote, type Api2StoreSettlement } from "@rpgm-tools/neo-angband-mod-sdk";
import { itemView } from "../agent/entity-views.js";
import { knownItem } from "../agent/known-world.js";
import type { GameState } from "../game/context.js";
import { FEAT } from "../generated/index.js";
import { tvalFindName } from "../obj/bind.js";
import type { GameObject } from "../obj/object.js";
import { storeAtGrid } from "./store-cmd.js";
import type { Store } from "./store.js";

type NegotiationFailure = { ok: false; failure: "negotiation-cancelled" | "negotiation-invalid" };
const CANCELLED = Symbol("cancelled negotiation");

export type StoreBargainingPrompt = (
  quote: Api2StoreQuote,
  rememberedOffer: number | undefined,
  signal: AbortSignal,
) => Promise<number | "accept" | "cancel">;

/** Whole numbers outside the quote's bounds would authorize a different trade. */
function within(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max;
}

export function makeStoreNegotiation(
  state: GameState,
  basePriceFor: (store: Store, obj: GameObject, selling: boolean, quantity: number) => number,
  noSelling: () => boolean,
) {
  let cancelPending: (() => void) | null = null;
  let nextId = 0;
  const policyFor = (store: Store, direction: Api2StoreQuote["direction"]) =>
    store.feat === FEAT.HOME || (direction === "sell" && noSelling())
      ? null : state.storeBehaviour?.negotiationHandler()?.() ?? null;

  function negotiate<Result extends { ok: boolean }>(
    store: Store,
    obj: GameObject,
    direction: Api2StoreQuote["direction"],
    amount: number,
    present: () => boolean,
    commit: (quantity: number, price: number) => Result,
    ask?: StoreBargainingPrompt,
  ): Promise<Result | NegotiationFailure> | null {
    const policy = policyFor(store, direction);
    if (!policy) return null;

    const cancelled: NegotiationFailure = { ok: false, failure: "negotiation-cancelled" };
    const invalid: NegotiationFailure = { ok: false, failure: "negotiation-invalid" };
    if (cancelPending || storeAtGrid(state) !== store || !present()) return Promise.resolve(cancelled);
    const maxQuantity = obj.number;
    if (!within(amount, 1, maxQuantity)) return Promise.resolve(invalid);

    const transactionId = ++nextId;
    const owner = store.owner;
    const kind = obj.kind;
    const turn = state.turn;
    const chunk = state.chunk;
    const { x, y } = state.actor.grid;
    const player = state.actor.player;
    const selling = direction === "sell";
    const purse = owner.maxCost;
    const deps = state.knownWorldDeps ?? {};
    const view = knownItem(state, deps, itemView(0, obj, state, deps, undefined, !selling), obj, !selling);
    const itemKey = view.aware ? recordKey("object", { type: tvalFindName(view.tval), name: view.label }) : null;
    const itemIdentity = itemKey ?? view.objectId ?? view.kindKey;
    const storeView = Object.freeze({ feat: store.feat, name: store.featName });
    const ownerView = Object.freeze({ index: owner.index, name: owner.name, purse });
    let quantity = amount;
    let basePrice = basePriceFor(store, obj, selling, quantity);
    let price = basePrice;
    let settlement: Api2StoreSettlement = { kind: "cancelled", transactionId };
    const isCurrent = (): boolean =>
      policyFor(store, direction) === policy && state.turn === turn && state.chunk === chunk &&
      state.actor.player === player && state.actor.grid.x === x && state.actor.grid.y === y &&
      storeAtGrid(state) === store && store.owner === owner &&
      owner.maxCost === purse && obj.kind === kind && obj.number === maxQuantity && present() &&
      basePriceFor(store, obj, selling, quantity) === basePrice;

    let closed = false;
    let playerOffer: number | undefined;
    const promptLifetime = new AbortController();
    const cancellation = new Promise<typeof CANCELLED>((resolve) => {
      cancelPending = () => {
        closed = true;
        promptLifetime.abort();
        resolve(CANCELLED);
      };
    });
    const deadline = setTimeout(() => cancelPending?.(), 300_000);
    const run = async (): Promise<Result | NegotiationFailure> => {
      try {
        for (let round = 0; round < 128; round++) {
          const maxPrice = selling
            ? Math.min(basePrice === 0 ? 0 : purse * quantity, Number.MAX_SAFE_INTEGER - player.au)
            : Number.MAX_SAFE_INTEGER;
          const minPrice = selling && basePrice === 0 ? 0 : 1;
          const quote: Api2StoreQuote = Object.freeze({
            transactionId, key: JSON.stringify([store.featName, itemIdentity, quantity]), direction,
            store: storeView, owner: ownerView, itemKey, itemName: view.baseName,
            quantity, maxQuantity, basePrice, price, maxPrice, gold: player.au, round,
            ...(ask ? { interactive: true as const } : {}),
            ...(playerOffer !== undefined ? { playerOffer } : {}),
          });
          playerOffer = undefined;
          const decision: unknown = await Promise.race([cancellation, policy.quote(quote)]);
          if (closed || decision === CANCELLED || !isCurrent()) return cancelled;
          if (!decision || typeof decision !== "object" || Array.isArray(decision)) return invalid;
          const action: unknown = Object.getOwnPropertyDescriptor(decision, "kind")?.value;
          const fieldCount = Reflect.ownKeys(decision).length;
          const acceptQuote = (): Result | NegotiationFailure => {
            const liveMax = selling ? Math.min(maxPrice, Number.MAX_SAFE_INTEGER - player.au) : maxPrice;
            if (!within(price, minPrice, liveMax)) return invalid;
            const result = commit(quantity, price);
            if (result.ok) settlement = { kind: "committed", quote };
            return result;
          };
          if (action === "accept" || action === "cancel") {
            if (fieldCount !== 1) return invalid;
            return action === "cancel" ? cancelled : acceptQuote();
          }
          if (action === "prompt") {
            if (!ask || (fieldCount !== 1 && fieldCount !== 2)) return invalid;
            const offerMax = selling ? maxPrice : Math.min(maxPrice, player.au);
            const remembered = Object.getOwnPropertyDescriptor(decision, "rememberedOffer")?.value;
            if (fieldCount === 2 && !within(remembered, minPrice, offerMax)) return invalid;
            const answer = await Promise.race([cancellation, ask(quote, remembered, promptLifetime.signal)]);
            if (closed || answer === CANCELLED || answer === "cancel" || !isCurrent()) return cancelled;
            if (answer === "accept") return acceptQuote();
            if (!within(answer, minPrice, offerMax)) return invalid;
            playerOffer = answer;
            continue;
          }
          if (fieldCount !== 2) return invalid;
          const offer: unknown = Object.getOwnPropertyDescriptor(decision, "price")?.value;
          const requested: unknown = Object.getOwnPropertyDescriptor(decision, "quantity")?.value;
          if (action === "counter" && within(offer, minPrice, maxPrice)) {
            price = offer;
          } else if (action === "quantity" && within(requested, 1, maxQuantity)) {
            quantity = requested;
            basePrice = basePriceFor(store, obj, selling, quantity);
            price = basePrice;
          } else {
            return invalid;
          }
        }
        return invalid;
      } catch {
        return invalid;
      } finally {
        clearTimeout(deadline);
        promptLifetime.abort();
        cancelPending = null;
        if (policyFor(store, direction) === policy) {
          try {
            void Promise.resolve(policy.settled?.(Object.freeze(settlement))).catch(() => undefined);
          } catch {
            /* Settlement observers cannot change the result of the trade. */
          }
        }
      }
    };
    return run();
  }

  return {
    negotiate,
    negotiates: (store: Store, direction: Api2StoreQuote["direction"]): boolean => policyFor(store, direction) !== null,
    cancelNegotiation: (): void => cancelPending?.(),
  };
}
