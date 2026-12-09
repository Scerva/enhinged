import type { Model } from '../model/types';
import { archive } from './archive';
import { attendance } from './attendance';
import { balance } from './balance';
import { byPeriod } from './byPeriod';
import { coldOpen } from './coldOpen';
import { dailyCap } from './dailyCap';
import { deletedAccounts } from './deletedAccounts';
import { diction } from './diction';
import { doubleText } from './doubleText';
import { funnel } from './funnel';
import { lastWord } from './lastWord';
import { likeComments } from './likeComments';
import { matchesPerMonth } from './matchesPerMonth';
import { matchShape } from './matchShape';
import { numberMoment } from './numberMoment';
import { openers } from './openers';
import { periodTable } from './periodTable';
import { replySpeed } from './replySpeed';
import { roses } from './roses';
import { spend } from './spend';
import { staleIntention } from './staleIntention';
import { staleProfile } from './staleProfile';
import { starters } from './starters';
import { stockOpener } from './stockOpener';
import { sweeps } from './sweeps';
import { timing } from './timing';
import { travel } from './travel';
import { trend } from './trend';
import { whoOpens } from './whoOpens';

export const METRICS = {
  funnel,
  matchShape,
  matchesPerMonth,
  periodTable,
  byPeriod,
  replySpeed,
  balance,
  lastWord,
  doubleText,
  openers,
  stockOpener,
  coldOpen,
  whoOpens,
  timing,
  numberMoment,
  trend,
  dailyCap,
  attendance,
  spend,
  roses,
  likeComments,
  sweeps,
  travel,
  archive,
  starters,
  staleIntention,
  staleProfile,
  diction,
  deletedAccounts,
} as const;

export type MetricId = keyof typeof METRICS;
export type Results = { [K in MetricId]: ReturnType<(typeof METRICS)[K]> };

export function runMetrics(m: Model): Results {
  const out = {} as Record<string, unknown>;
  for (const id of Object.keys(METRICS) as MetricId[]) out[id] = METRICS[id](m);
  return out as Results;
}
