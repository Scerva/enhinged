export type Dir = 'sent' | 'received';

/**
 * `text` is kept only for the user's opener (phone-like strings redacted). It is blank for every
 * other message, so the model never holds anything she wrote.
 */
export type Msg = { t: Date; dir: Dir; text: string; i: number };

export type Match = {
  id: string;
  msgs: Msg[];
  start: Date;
  end: Date;
  nSent: number;
  nRecv: number;
  openedBy: Dir;
  /** First message text, only when the user opened. */
  opener?: string;
  /**
   * First message, from either side, that looks like a phone number, and which sides shared one. Numbers the user
   * sent only count if the match wrote at least once. The number itself is not kept.
   */
  number?: { t: Date; i: number; gave: boolean; got: boolean };
  /** Median hours from a received message to the user's next message, at turn switches only. */
  myLatencyMedianH?: number;
  /** Every received→sent turn-switch latency in hours. */
  latenciesH: number[];
};

export type Stamped = { t: Date; comment: string | null };
export type PromptAnswer = { active: boolean; t: Date; answer: string; prompt: string | null };
export type Poll = { active: boolean; t: Date; options: string[]; prompt: string | null };
export type Media = { active: boolean; t: Date; prompt: string | null; caption: string | null };

export type UserInfo = {
  firstName: string | null;
  lastName: string | null;
  location: string | null;
  signup: Date | null;
  datingIntention: string | null;
};

export type Model = {
  /** IANA zone used for all local bucketing. */
  tz: string;
  /** Latest activity timestamp in the export. All "latest 12 months" windows end here. */
  asOf: Date;
  /** Earliest activity timestamp (or signup, if earlier). */
  firstEvent: Date;
  user: UserInfo;
  likes: Stamped[];
  skips: Date[];
  roses: Stamped[];
  blocks: Date[];
  /** Sorted by start. */
  matches: Match[];
  prompts: PromptAnswer[];
  polls: Poll[];
  media: Media[];
  starters: { t: Date | null; tips: string[] }[];
  /** user_history snapshots with blanks forward-filled, sorted by time. */
  metroHistory: { t: Date; metro: string | null }[];
  /** Count of "Paywall Action" consent rows, or null when the file is absent. */
  paywall: number | null;
  purchases: { usd: number | null; product: string | null }[] | null;
  /** Sorted epoch ms of app requests, or null when absent. */
  http: Float64Array | null;
};
