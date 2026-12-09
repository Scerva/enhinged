import type { Model } from '../model/types';

export type SpendResult = { n: number; spend: number; purchases: number; paywall: number | null };

export function spend(m: Model): SpendResult | null {
  if (m.purchases === null && m.paywall === null) return null;
  const paid = (m.purchases ?? []).filter((p) => p.usd !== null);
  const total = paid.reduce((s, p) => s + p.usd!, 0);
  return { n: paid.length, spend: Math.round(total * 100) / 100, purchases: paid.length, paywall: m.paywall };
}
