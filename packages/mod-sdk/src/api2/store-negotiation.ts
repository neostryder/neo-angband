import type { ModApi2 } from "./domains.js";

/** All prices are whole-stack totals in gold. */
export interface Api2StoreQuote {
  readonly transactionId: number;
  readonly key: string;
  readonly direction: "buy" | "sell";
  readonly store: { readonly feat: number; readonly name: string };
  readonly owner: { readonly index: number; readonly name: string; readonly purse: number };
  readonly itemKey: string | null;
  readonly itemName: string;
  readonly quantity: number;
  readonly maxQuantity: number;
  readonly basePrice: number;
  readonly price: number;
  readonly maxPrice: number;
  readonly gold: number;
  readonly round: number;
  readonly interactive?: true;
  readonly playerOffer?: number;
}

export type Api2StoreDecision =
  | { readonly kind: "accept" }
  | { readonly kind: "counter"; readonly price: number }
  | { readonly kind: "quantity"; readonly quantity: number }
  | { readonly kind: "prompt"; readonly rememberedOffer?: number }
  | { readonly kind: "cancel" };

export type Api2StoreSettlement =
  | { readonly kind: "committed"; readonly quote: Api2StoreQuote }
  | { readonly kind: "cancelled"; readonly transactionId: number };

export interface Api2StoreNegotiation {
  quote(mod: ModApi2, quote: Api2StoreQuote): Api2StoreDecision | Promise<Api2StoreDecision>;
  settled?(mod: ModApi2, result: Api2StoreSettlement): void | Promise<void>;
}

/** The host binds the mod's API before it installs a negotiation policy. */
export interface Api2StoreNegotiationHandler {
  quote(quote: Api2StoreQuote): unknown;
  settled?(result: Api2StoreSettlement): void | Promise<void>;
}
