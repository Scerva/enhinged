import { count } from '../lib/stats';
import type { Model } from '../model/types';

export type DeletedAccountsResult = { n: number; count: number };

/** Chats with five or more sent messages and none received: replies may have vanished. Always reported (notes). */
export function deletedAccounts(m: Model): DeletedAccountsResult {
  return { n: m.matches.length, count: count(m.matches, (x) => x.nRecv === 0 && x.nSent >= 5) };
}
