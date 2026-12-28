/** Minimum denominator for any metric. Below this, the metric returns null and its item is hidden. */
export const MIN_N = 15;

/** Free daily like allowance. `dailyCap` counts days at or above it. */
export const CAP = 7;

/** A message matching this, sent or received, counts as a phone number. The number itself is never stored. */
export const PHONE_RE = /\d{3}[\s\-.)]*\d{3}[\s\-.]*\d{4}/;

/** Gap that starts a new app session, in minutes. */
export const SESSION_GAP_MIN = 10;

/** Silence before a repeated sent message counts as a double text, in hours. */
export const DOUBLE_TEXT_GAP_H = 6;

/** Common misspellings checked in prompt answers and poll options: wrong → right. */
export const MISSPELLINGS: Record<string, string> = {
  omasake: 'omakase',
  definately: 'definitely',
  seperate: 'separate',
  expresso: 'espresso',
  alot: 'a lot',
  wierd: 'weird',
  occassionally: 'occasionally',
  restaraunt: 'restaurant',
};

/** Filler phrases checked in prompt answers and poll options. */
export const FILLERS = ['or whatever', 'idk', 'lol', 'tbh'];

/** Matches a dating intention that reads like a temporary note. */
export const STALE_INTENTION_RE = /\d{1,2}\/\d{1,2}|until|visiting|in town|this week/i;

/** The CODE in CODE.goatcounter.com, where page visits are counted. Empty means nothing is counted or sent. */
export const GOATCOUNTER_CODE: string = 'scervaenhinged';
