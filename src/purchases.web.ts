// Web pays with Dodo (api.ts checkout). Same shape as purchases.ts.
import type { PRICE } from './Me';
type Plan = keyof typeof PRICE;
export const initStore = async () => {};
export const priceOf = (_: Plan): { total: string; month: string; trial: boolean } | null => null;
export const buy = async (_: Plan) => false;
export const restore = async () => {};
export const loadPrices = async () => '';
