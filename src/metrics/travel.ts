import type { Model } from '../model/types';

export type TravelResult = { n: number; home: string; cities: string[] };

/** Metros other than home in user_history. Home is the metro held longest. */
export function travel(m: Model): TravelResult | null {
  const h = m.metroHistory;
  if (!h.length) return null;
  const held = new Map<string, number>();
  const order: string[] = [];
  h.forEach((s, k) => {
    if (!s.metro) return;
    if (!held.has(s.metro)) order.push(s.metro);
    const until = (h[k + 1]?.t ?? m.asOf).getTime();
    held.set(s.metro, (held.get(s.metro) ?? 0) + Math.max(0, until - s.t.getTime()));
  });
  if (!order.length) return null;
  let home = order[0];
  for (const c of order) if (held.get(c)! > held.get(home)!) home = c;
  const cities = order.filter((c) => c.toLowerCase() !== home.toLowerCase());
  return cities.length ? { n: cities.length, home, cities } : null;
}
