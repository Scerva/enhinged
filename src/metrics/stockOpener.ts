import type { Model } from '../model/types';
import { openers, type StockOpener } from './openers';

export type StockOpenerResult = StockOpener & { n: number };

/** The worst repeated opener, if one replies below the user's overall opener rate. */
export function stockOpener(m: Model): StockOpenerResult | null {
  const o = openers(m);
  if (!o?.worstStock) return null;
  return { ...o.worstStock, n: o.worstStock.uses };
}
