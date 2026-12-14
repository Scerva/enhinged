import type { MetricId, Results } from '../../metrics';
import type { Bank } from '../engine';
import { balance, deletedAccounts, doubleText, lastWord, numberMoment, replySpeed } from './conversation';
import { attendance, dailyCap, spend, sweeps, trend } from './habits';
import { coldOpen, likeComments, openers, roses, stockOpener, timing, whoOpens } from './opening';
import { byPeriod, funnel, matchesPerMonth, matchShape, periodTable } from './pipeline';
import { archive, diction, staleIntention, staleProfile, starters, travel } from './profile';

export type Banks = { [K in MetricId]: Bank<NonNullable<Results[K]>> };

/** Ordered as the readout shows them. */
export const BANKS: Banks = {
  funnel,
  matchesPerMonth,
  trend,
  periodTable,
  byPeriod,
  matchShape,
  openers,
  coldOpen,
  stockOpener,
  whoOpens,
  replySpeed,
  balance,
  lastWord,
  doubleText,
  numberMoment,
  deletedAccounts,
  timing,
  likeComments,
  roses,
  dailyCap,
  attendance,
  spend,
  sweeps,
  staleProfile,
  staleIntention,
  diction,
  archive,
  starters,
  travel,
};
