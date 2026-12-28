/**
 * Combination acknowledgments: lines that only fire when two or more metrics together tell a
 * story neither tells alone. Each rule scores how strongly it applies; the readout shows the
 * strongest few.
 */
import type { MetricId, Results } from '../metrics';
import { int, num, pct, signedPct } from './format';
import { duration } from './banks/conversation';
import { dayLabel } from './dates';
import { fill, hash, type Vars } from './engine';
import { speak, type Voice } from './voice';

export type Combo = {
  id: string;
  /** Metrics the rule reads. Two picked lines never share one, except the funnel. */
  uses: MetricId[];
  /** null when the rule doesn't apply; otherwise a strength, roughly 0–1, used to rank. */
  score: (r: Results) => number | null;
  vars: (r: Results) => Vars;
  lines: string[];
  /** Replaces `lines` when the report is for a woman. */
  women: string[];
};

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const HEY = /^(hey|hi|hello|hey there|hi there|heyy+|hii+|yo|sup|what'?s up)[!. ]*$/i;

export const COMBOS: Combo[] = [
  {
    id: 'you-give-yours',
    uses: ['funnel'],
    score: (r) => (r.funnel && r.funnel.gave >= 5 && r.funnel.gave >= r.funnel.got * 2 ? 0.45 + clamp(r.funnel.gave / 100) / 2 : null),
    vars: (r) => ({ gave: int(r.funnel!.gave), got: int(r.funnel!.got), numbers: int(r.funnel!.numbers) }),
    lines: [
      'You gave out your number in {gave} chats and got one in {got}. You make the offer and let them text first.',
      'In {gave} of {numbers} chats that ended in a number, yours was on the table. That skips the awkward ask.',
      'You hand yours over: {gave} given, {got} received.',
      '{gave} people have your number. {got} gave you theirs.',
      'You don’t ask for numbers, you offer one. {gave} times so far.',
    ],
    women: [
      '{gave} people got your number and {got} gave you theirs. They ask, you decide.',
      'You gave out your number {gave} times. At least you know who to expect a text from.',
      '{gave} numbers given, {got} received. The next move is [hers], and you’ll see who makes it.',
    ],
  },
  {
    id: 'they-give-theirs',
    uses: ['funnel'],
    score: (r) => (r.funnel && r.funnel.got >= 5 && r.funnel.got >= r.funnel.gave * 2 ? 0.4 + clamp(r.funnel.got / 100) / 2 : null),
    vars: (r) => ({ gave: int(r.funnel!.gave), got: int(r.funnel!.got), numbers: int(r.funnel!.numbers) }),
    lines: [
      '{got} matches gave you their number. You gave yours in {gave} chats. The first text is usually on you.',
      'Numbers come to you: {got} received, {gave} given.',
      'You collect numbers more than you hand them out, {got} to {gave}.',
      'In {got} of {numbers} chats that ended in a number, you were given one. Hopefully you texted.',
      '{got} numbers received, {gave} given. If a chat stalls at the ask, try offering yours.',
    ],
    women: [
      '{got} people gave you their number and you gave yours to {gave}. You like to keep the first text in your hands.',
      '{got} numbers received, {gave} given. You decide who hears from you.',
      'You have {got} of their numbers and gave out {gave} of yours. Smart.',
    ],
  },
  {
    id: 'fast-but-no-numbers',
    uses: ['funnel', 'replySpeed'],
    score: (r) => (r.replySpeed && r.funnel && r.replySpeed.medianH <= 1 && r.funnel.numberRate < 0.1 ? 0.6 + clamp((0.1 - r.funnel.numberRate) * 4) : null),
    vars: (r) => ({ med: duration(r.replySpeed!.medianH), num: pct(r.funnel!.numberRate) }),
    lines: [
      'You reply in {med}, yet only {num} of matches end in a number. Speed keeps chats alive; it doesn’t close them.',
      'Lightning replies ({med}), slow results ({num}). The missing piece is asking.',
      'You’re always there in {med}, and still only {num} end in a number. Being available isn’t the same as making a plan.',
      'Fast hands, no close: {med} replies, {num} numbers.',
      'Your reply speed is elite and your number rate isn’t. Somewhere around message ten, suggest a drink.',
      'Instant replies make you easy to talk to. They don’t make you hard to forget. {num} numbers.',
    ],
    women: [
      'You reply in {med} and only {num} of matches get as far as a number. You’ve made it easy enough. The rest is on them.',
      'Quick replies ({med}), few numbers ({num}). If you like someone, hand yours over. Waiting for them to ask isn’t working.',
    ],
  },
  {
    id: 'slow-but-closes',
    uses: ['funnel', 'replySpeed'],
    score: (r) => (r.replySpeed && r.funnel && r.replySpeed.medianH >= 8 && r.funnel.numberRate >= 0.15 ? 0.55 + clamp(r.funnel.numberRate - 0.15) : null),
    vars: (r) => ({ med: duration(r.replySpeed!.medianH), num: pct(r.funnel!.numberRate) }),
    lines: [
      'You take {med} to reply and still close {num} of matches. Unhurried works for you.',
      'Slow replies, strong close: {med} and {num}. Don’t let anyone rush you.',
      'Your replies take {med}. Your number rate is {num}. Apparently mystery pays.',
      'Proof that speed isn’t everything: {med} replies, {num} numbers.',
      'You make [him] wait {med} and the chat still ends in a number {num} of the time.',
    ],
    women: [
      'You take {med} to reply and {num} of matches still end in a number. They’ll wait.',
      '{med} between replies and {num} end in a number. You’re worth the wait, and it shows.',
    ],
  },
  {
    id: 'carrying-and-last-word',
    uses: ['balance', 'lastWord'],
    score: (r) => (r.balance && r.lastWord && r.balance.ratio >= 1.5 && r.lastWord.share >= 0.65 ? 0.5 + clamp((r.balance.ratio - 1.5) / 2) + clamp(r.lastWord.share - 0.65) : null),
    vars: (r) => ({ ratio: num(r.balance!.ratio, 1), last: pct(r.lastWord!.share) }),
    lines: [
      'You send {ratio}× [his] messages and have the last word in {last} of chats. You’re carrying conversations [he][’s|’ve] already left.',
      '{ratio}× the messages, {last} of the endings. The effort is one-sided and the silence proves it.',
      'You write more and you write last: {ratio}× and {last}. Match [his] pace and stop sooner.',
      'Heavy lifting plus the last word, {last} of the time. That’s the profile of a chat [he][’s|’re] politely finishing.',
      'When you’re writing {ratio}× as much, the chat usually ends on you. Yours do, {last} of the time.',
      'More messages, more unanswered endings. {ratio}× and {last}.',
    ],
    women: [
      'You send {ratio}× as many messages and write last in {last} of chats. Put the phone down first for once.',
      '{ratio}× the messages and {last} of the last words. You deserve someone who writes back.',
    ],
  },
  {
    id: 'let-her-open',
    uses: ['whoOpens'],
    score: (r) => (r.whoOpens?.ratio != null && r.whoOpens.ratio >= 2.2 && r.whoOpens.herShare < 0.3 ? 0.4 + clamp((r.whoOpens.ratio - 2.2) / 3) : null),
    vars: (r) => ({ ratio: num(r.whoOpens!.ratio, 1), her: pct(r.whoOpens!.herShare), herConv: pct(r.whoOpens!.herConv) }),
    lines: [
      'Chats [he] [starts|start] convert {ratio}× better, but [he] only [starts|start] {her}. Your profile should give [him] something to open on.',
      '{herConv} of the chats [he] [starts|start] end in a number, but [he] [opens|open] just {her}. Better prompts mean more of those.',
      '{ratio}× better when [he] [messages|message] first. Write prompts that practically ask a question.',
      '[He] [opens|open] {her} of chats and those are your best ones. Make [his] first move easier.',
      'The fastest route to a number is [his] opener. Right now that happens {her} of the time.',
    ],
    women: [
      '[He] [starts|start] only {her} of chats, and those are {ratio}× more likely to end in a number. Give [him] an easy way in.',
      'The people who write to you first are the ones who follow through, {ratio}×. More prompts, more of those.',
    ],
  },
  {
    id: 'hey-and-cold',
    uses: ['stockOpener', 'coldOpen'],
    score: (r) => (r.stockOpener && r.coldOpen && HEY.test(r.stockOpener.text.trim()) && r.coldOpen.pct < 0.45 ? 0.6 + clamp(r.stockOpener.uses / 100) : null),
    vars: (r) => ({ text: r.stockOpener!.text, uses: int(r.stockOpener!.uses), rate: pct(r.stockOpener!.rate), cold: pct(r.coldOpen!.pct) }),
    lines: [
      '“{text}” {uses} times at {rate}, and a {cold} cold-open rate overall. The first line is the whole problem.',
      'Your openers get {cold}, and “{text}” is a big reason why: {rate} over {uses} tries.',
      'Fix one habit and your numbers move: stop opening with “{text}”.',
      '“{text}” is dragging every chat you start. Your other openers do better than {rate}.',
      '{uses} “{text}”s. That’s {uses} matches that never saw your personality.',
    ],
    women: [
      'You open with “{text}” and {cold} of your chats get going. You wouldn’t answer it either.',
      '“{text}”, {uses} times, answered {rate}. You’re funnier than that. Let them see it.',
    ],
  },
  {
    id: 'long-openers-but-short-habit',
    uses: ['openers'],
    score: (r) => (r.openers && r.openers.longRate !== null && r.openers.shortRate !== null && r.openers.longRate >= r.openers.shortRate + 0.2 && r.openers.medianLen <= 25 ? 0.5 + clamp(r.openers.longRate - r.openers.shortRate) : null),
    vars: (r) => ({ long: pct(r.openers!.longRate), short: pct(r.openers!.shortRate), len: int(r.openers!.medianLen) }),
    lines: [
      'Long openers get {long}; short ones get {short}. Your median is {len} characters. You know what works and don’t do it.',
      'Your data says write more ({long} vs {short}), and your habit says {len} characters.',
      'Your best openers are long. Your typical opener is {len} characters. Close that gap.',
      'Every time you write a real opener, it works ({long}). You mostly don’t ({len} characters median).',
      'The fix is free: add a sentence. Long openers {long}, short {short}.',
    ],
    women: [
      'Your long openers get {long} and your short ones {short}, yet your usual is {len} characters. You’re holding back.',
      'When you say more, people answer: {long} against {short}. You usually stop at {len} characters.',
    ],
  },
  {
    id: 'volume-swiper',
    uses: ['funnel', 'dailyCap'],
    score: (r) => (r.dailyCap && r.funnel?.matchesPer100Likes != null && r.dailyCap.pct >= 0.5 && r.funnel.matchesPer100Likes < 6 ? 0.55 + clamp(r.dailyCap.pct - 0.5) : null),
    vars: (r) => ({ cap: pct(r.dailyCap!.pct), mp100: num(r.funnel!.matchesPer100Likes, 1) }),
    lines: [
      'You hit the like limit on {cap} of days and match on {mp100} of every 100. Fewer, better likes would beat this.',
      'Maxing out likes ({cap} of days) for {mp100} matches per 100. Volume isn’t the lever.',
      'You spend every like and most of them bounce: {mp100} matches per 100.',
      'Capped {cap} of days, matching {mp100}%. A comment on half as many likes would likely match more.',
      'The cap stops you most days. Your match rate suggests it’s doing you a favor.',
    ],
    women: [
      'You use every like on {cap} of days, for {mp100} matches per 100. Like fewer people, and only ones who’d impress your friends.',
      'Out of likes {cap} of days, {mp100} matches per 100. You’re being kinder than the crowd deserves.',
    ],
  },
  {
    id: 'comments-pay',
    uses: ['funnel', 'likeComments'],
    score: (r) => (r.likeComments && r.funnel?.matchesPer100Likes != null && r.likeComments.share >= 0.4 && r.funnel.matchesPer100Likes >= 8 ? 0.5 + clamp(r.likeComments.share - 0.4) : null),
    vars: (r) => ({ share: pct(r.likeComments!.share), mp100: num(r.funnel!.matchesPer100Likes, 1) }),
    lines: [
      'You comment on {share} of likes and match on {mp100} of every 100. The comments are earning their keep.',
      'Commented likes, strong match rate: {share} and {mp100} per 100. Keep typing.',
      'Your likes say something, and it shows: {mp100} matches per 100.',
      'A high-comment, high-match profile. {share} of likes carry a line.',
      'Your comments are doing the work an opener would. {mp100} matches per 100 likes.',
    ],
    women: [
      'You comment on {share} of likes and get {mp100} matches per 100. Saying what you think works.',
      '{share} of your likes come with a comment, and people respond to it: {mp100} matches per 100.',
    ],
  },
  {
    id: 'silent-likes-low-match',
    uses: ['funnel', 'likeComments'],
    score: (r) => (r.likeComments && r.funnel?.matchesPer100Likes != null && r.likeComments.share < 0.1 && r.funnel.matchesPer100Likes < 5 ? 0.5 + clamp(0.1 - r.likeComments.share) * 3 : null),
    vars: (r) => ({ share: pct(r.likeComments!.share), mp100: num(r.funnel!.matchesPer100Likes, 1) }),
    lines: [
      'Only {share} of likes have a comment, and you match on {mp100} per 100. Those two are related.',
      'Bare likes, low match rate. Try a comment on the next twenty and compare.',
      '{mp100} matches per 100 likes, and nearly all of them were silent. Say something.',
      'A heart with no words is easy to skip. You send a lot of those.',
      'Your likes are quiet and your match rate is low. Cheapest experiment on this page: comment.',
    ],
    women: [
      '{share} of your likes have a comment, and {mp100} in 100 match. Tell them what caught your eye.',
      'You like quietly and match rarely, {mp100} per 100. One line from you would stand out.',
    ],
  },
  {
    id: 'hours-no-results',
    uses: ['funnel', 'attendance'],
    score: (r) => (r.attendance && r.funnel && r.attendance.hours >= 60 && r.funnel.numbers <= 3 ? 0.6 + clamp(r.attendance.hours / 300) : null),
    vars: (r) => ({ hours: num(r.attendance!.hours, 0), numbers: int(r.funnel!.numbers) }),
    lines: [
      '{hours} hours in the app this year, {numbers} numbers all time. Time is not the missing ingredient.',
      'You’re in the app constantly ({hours} hours) and closing rarely ({numbers}).',
      '{hours} hours of scrolling for {numbers} numbers. Swap an hour of swiping for ten minutes on your prompts.',
      'Attendance: excellent. Results: {numbers} numbers.',
      'The app gets {hours} hours of your year. It owes you more than {numbers} numbers.',
    ],
    women: [
      '{hours} hours this year and {numbers} numbers ever. Hinge is getting more out of this than you are.',
      'You’ve given this {hours} hours in a year. {numbers} numbers is not a fair trade.',
    ],
  },
  {
    id: 'paid-and-declining',
    uses: ['trend', 'spend'],
    score: (r) => (r.spend && r.trend && r.spend.spend >= 30 && r.trend.rel <= -0.15 ? 0.6 + clamp(r.spend.spend / 400) : null),
    vars: (r) => ({ spend: `$${num(r.spend!.spend, 0)}`, rel: signedPct(r.trend!.rel) }),
    lines: [
      '{spend} spent, and your number rate is {rel} year over year. The upgrade didn’t fix it.',
      'You paid {spend} and closed less ({rel}). Money isn’t the bottleneck.',
      '{spend} in, {rel} out. Spend the next month on the profile instead.',
      'Premium features, declining results: {spend} and {rel}.',
      'You’re paying more and getting less. {rel} on numbers.',
    ],
    women: [
      '{spend} spent, and fewer matches end in a number than last year ({rel}). Hinge owes you an apology.',
      'You paid {spend} and it went {rel}. Keep the money and buy yourself dinner.',
    ],
  },
  {
    id: 'free-and-efficient',
    uses: ['funnel', 'spend'],
    score: (r) => (r.spend && r.funnel?.likesPerNumber != null && r.spend.spend === 0 && r.funnel.likesPerNumber <= 50 ? 0.45 + clamp((50 - r.funnel.likesPerNumber) / 60) : null),
    vars: (r) => ({ lpn: num(r.funnel!.likesPerNumber, 0), paywall: int(r.spend!.paywall) }),
    lines: [
      '$0 spent and a number every {lpn} likes. Hinge’s worst nightmare: a free user who wins.',
      'No subscription, {lpn} likes per number. You don’t need the upgrade.',
      'Free tier, strong close. Keep your wallet in your pocket.',
      'Everything here was done for free, at {lpn} likes a number.',
      'Hinge offered {paywall} times. You didn’t need it.',
    ],
    women: [
      '$0 spent and a number for every {lpn} likes. Why would you pay for this?',
      'A number every {lpn} likes, for free. The upgrade needs you more than you need it.',
    ],
  },
  {
    id: 'out-of-sync',
    uses: ['replySpeed', 'timing'],
    score: (r) => (r.timing && r.replySpeed && r.timing.overlap < 0.4 && r.replySpeed.medianH >= 4 ? 0.5 + clamp(0.4 - r.timing.overlap) * 2 : null),
    vars: (r) => ({ swipe: r.timing!.swipeWindow, her: r.timing!.herWindow, med: duration(r.replySpeed!.medianH) }),
    lines: [
      'You’re on at {swipe}, [he] [writes|write] at {her}, and your replies take {med}. The clock is part of the slowness.',
      'Different hours and a {med} reply time: every chat with you runs on a delay.',
      '[He] [messages|message] {her}; you show up {swipe}. That’s where the {med} comes from.',
      'Try being online {her} for a week. Your reply time ({med}) would shrink on its own.',
      'Your schedule and [hers] barely overlap, and it shows in your reply time: {med}.',
    ],
    women: [
      '[He] [writes|write] {her}, you’re on {swipe}, and you reply in {med}. Nobody is being ignored. You’re just never on together.',
      'You keep different hours from your matches and take {med} to reply. You’re not playing hard to get, but it looks that way.',
    ],
  },
  {
    id: 'double-text-and-deleted',
    uses: ['doubleText', 'deletedAccounts'],
    score: (r) => (r.doubleText && r.deletedAccounts.count >= 3 && r.doubleText.matchShare >= 0.2 ? 0.55 + clamp(r.deletedAccounts.count / 15) : null),
    vars: (r) => ({ dt: int(r.doubleText!.count), gone: int(r.deletedAccounts.count), rev: pct(r.doubleText!.reviveRate) }),
    lines: [
      '{dt} double texts and {gone} chats with five-plus unanswered messages. You keep knocking after the lights go out.',
      'Persistence is a pattern here: {dt} follow-ups, {gone} full monologues.',
      'Your follow-ups revive {rev}, and {gone} chats never answered at all. A three-strikes rule would save you time.',
      '{gone} one-way chats and {dt} double texts. Silence is an answer.',
      'You don’t give up, {dt} times over. Some of those chats gave up first.',
    ],
    women: [
      '{dt} follow-ups and {gone} chats where nobody ever answered. Your effort is going to the wrong people.',
      '{gone} people got five messages and gave you nothing. Cut them off at two.',
    ],
  },
  {
    id: 'purge-and-dead',
    uses: ['matchShape', 'sweeps'],
    score: (r) => (r.sweeps && r.matchShape && r.matchShape.deadShare >= 0.45 ? 0.45 + clamp(r.sweeps.top[0].count / 30) : null),
    vars: (r) => ({ top: int(r.sweeps!.top[0].count), date: dayLabel(r.sweeps!.top[0].date), dead: pct(r.matchShape!.deadShare) }),
    lines: [
      '{dead} of matches never replied, and on {date}, you unmatched {top} at once. Clearing the graveyard.',
      'A lot of silent matches ({dead}) and a big sweep on {date}. That’s a reset, not a fix.',
      'You purge dead matches in bulk ({top} on {date}). Fewer would die if openers changed.',
      'The sweep on {date} cleared {top}. With {dead} silent, the list will fill up again.',
      'Mass unmatching is treating the symptom. {dead} never replied.',
    ],
    women: [
      '{dead} of matches never wrote back, and on {date} you cleared out {top}. They had their chance.',
      'You removed {top} people on {date}. With {dead} never replying, they were only taking up room.',
    ],
  },
  {
    id: 'stale-and-declining',
    uses: ['trend', 'staleProfile'],
    score: (r) => (r.staleProfile && r.trend && r.staleProfile.days >= 180 && r.trend.rel <= -0.1 ? 0.65 + clamp(r.staleProfile.days / 1000) : null),
    vars: (r) => ({ days: int(r.staleProfile!.days), rel: signedPct(r.trend!.rel) }),
    lines: [
      'Your profile hasn’t changed in {days} days and your number rate is {rel}. Those two are probably linked.',
      '{days} days on the same answers, {rel} on numbers. The deck has seen this version.',
      'A stale profile and a falling trend: {days} days, {rel}. Rewrite one prompt this week.',
      'Same profile, worse results. {days} days since an edit; {rel} year over year.',
      'People who’ve passed on you before keep seeing the same profile. {days} days.',
    ],
    women: [
      'Your profile is {days} days old and numbers are {rel}. New photos would do more than new matches.',
      '{days} days since an edit, {rel} on numbers. You’ve moved on. Your profile should too.',
    ],
  },
  {
    id: 'fresh-and-rising',
    uses: ['trend', 'staleProfile'],
    score: (r) => (r.staleProfile && r.trend && r.staleProfile.days <= 90 && r.trend.rel >= 0.2 ? 0.55 + clamp(r.trend.rel / 2) : null),
    vars: (r) => ({ days: int(r.staleProfile!.days), rel: signedPct(r.trend!.rel) }),
    lines: [
      'You edited your profile {days} days ago and your number rate is {rel}. The rewrite worked.',
      'Fresh profile, rising numbers: {rel}.',
      'Recent edits and a better year. Coincidence is unlikely.',
      'The new profile is earning: {rel} year over year.',
      'Updated {days} days ago, up {rel}. Keep iterating.',
    ],
    women: [
      'You updated your profile {days} days ago and you’re {rel} on numbers. The new you is a hit.',
      'A recent edit and a better year, {rel}. They noticed.',
    ],
  },
  {
    id: 'traveler-intention',
    uses: ['travel', 'staleIntention'],
    score: (r) => (r.staleIntention && r.travel ? 0.7 : null),
    vars: (r) => ({ text: r.staleIntention!.text, home: r.travel!.home, cities: r.travel!.cities.slice(0, 3).join(', ') }),
    lines: [
      'Your intention says “{text}”, and you’ve swiped from {cities}. [He] can’t tell where you actually live.',
      '“{text}” plus trips to {cities}. The profile reads as someone passing through.',
      'Between “{text}” and your travel history, your profile looks temporary. Home is {home}; say so.',
      'A traveler with a dated intention: “{text}”. Update it before the next trip.',
      'You’ve been on in {cities}, and your intention still says “{text}”.',
    ],
    women: [
      'Your profile says “{text}” and you’ve been on in {cities}. People can’t tell if you’re staying.',
      '“{text}”, plus {cities}. Say you live in {home} and you’ll get fewer tour guides.',
    ],
  },
  {
    id: 'typo-and-reused',
    uses: ['archive', 'diction'],
    score: (r) => (r.diction && r.archive && r.diction.hits.some((h) => h.kind === 'misspelling') && r.archive.recurringAnswers.length > 0 ? 0.5 : null),
    vars: (r) => {
      const t = r.diction!.hits.find((h) => h.kind === 'misspelling')!;
      return { typo: t.term, fix: t.fix ?? '', answer: r.archive!.recurringAnswers[0].text };
    },
    lines: [
      'You’ve rewritten “{answer}” many times and never caught “{typo}”. Proofread the one you keep.',
      '“{typo}” survived every edit, including all the versions of “{answer}”.',
      'You reuse answers and you reuse typos. “{fix}”, not “{typo}”.',
      'All those rewrites and “{typo}” is still in there.',
      'Your favorite answer and your favorite typo have both been around a while.',
    ],
    women: [
      'You keep rewriting “{answer}” and “{typo}” keeps surviving. It’s “{fix}”.',
      '“{answer}” got all the attention. “{typo}” needed some.',
    ],
  },
  {
    id: 'quick-number-same-day',
    uses: ['matchShape', 'numberMoment'],
    score: (r) => (r.numberMoment && r.matchShape && r.numberMoment.hours < 24 && r.matchShape.sameDayShare >= 0.5 ? 0.5 + clamp((24 - r.numberMoment.hours) / 48) : null),
    vars: (r) => ({ time: duration(r.numberMoment!.hours), i: r.numberMoment!.i, same: pct(r.matchShape!.sameDayShare) }),
    lines: [
      'Numbers arrive {time} in, and {same} of chats are over within a day. Day one is everything for you.',
      'If it’s going to happen, it happens by message {i}, the same day. Don’t nurse chats past that.',
      'Your chats are decided fast: {time} to a number, {same} done same-day.',
      'Same-day chats, same-day numbers. If day two arrives without one, move on.',
      'You win early or not at all: number by message {i}.',
    ],
    women: [
      'Numbers get swapped about {time} in, and {same} of chats end the same day. You know quickly, and so do they.',
      'By message {i} numbers are swapped or you’ve lost interest. {same} of chats are over in a day.',
    ],
  },
  {
    id: 'slow-number-long-chats',
    uses: ['matchShape', 'numberMoment'],
    score: (r) => (r.numberMoment && r.matchShape && r.numberMoment.i >= 25 && r.matchShape.share10plus >= 0.3 ? 0.5 + clamp(r.numberMoment.i / 80) : null),
    vars: (r) => ({ i: r.numberMoment!.i, ten: pct(r.matchShape!.share10plus) }),
    lines: [
      'Your numbers come around message {i}, and {ten} of chats run long. You’re texting through what should be a date.',
      'Long chats, late numbers: message {i}. Ask around message 12 and see what happens.',
      'You’re a great pen pal. The number shows up at message {i}.',
      '{ten} of chats pass ten messages, and still the number waits until {i}. Ask sooner.',
      'Every chat with you is a slow build. Message {i}, typically.',
    ],
    women: [
      'Numbers get swapped around message {i}. At that point you’ve basically had the first date.',
      '{ten} of chats pass ten messages and the number still waits until {i}. Tell [him] when you’re free.',
    ],
  },
  {
    id: 'improving-across-board',
    uses: ['matchesPerMonth', 'trend'],
    score: (r) => (r.trend && r.matchesPerMonth?.prior != null && r.trend.rel >= 0.2 && r.matchesPerMonth.recent >= r.matchesPerMonth.prior * 1.15 ? 0.7 + clamp(r.trend.rel / 2) : null),
    vars: (r) => ({ rel: signedPct(r.trend!.rel), recent: num(r.matchesPerMonth!.recent, 1), prior: num(r.matchesPerMonth!.prior, 1) }),
    lines: [
      'More matches ({prior} to {recent} a month) and a better close ({rel}). Your best year, by both measures.',
      'Up at the top of the funnel and the bottom. Whatever you changed this year, write it down.',
      'You match more and close more. {recent} a month, {rel} on numbers.',
      'A clean sweep of improvement: volume up, number rate {rel}.',
      'This is what a good year looks like in data.',
    ],
    women: [
      '{recent} matches a month, up from {prior}, and {rel} on numbers. It’s going well. Enjoy it.',
      'More matches and more follow-through, {rel}. You’re having a year.',
    ],
  },
  {
    id: 'more-matches-worse-close',
    uses: ['matchesPerMonth', 'trend'],
    score: (r) => (r.trend && r.matchesPerMonth?.prior != null && r.trend.rel <= -0.15 && r.matchesPerMonth.recent >= r.matchesPerMonth.prior * 1.15 ? 0.6 : null),
    vars: (r) => ({ rel: signedPct(r.trend!.rel), recent: num(r.matchesPerMonth!.recent, 1), prior: num(r.matchesPerMonth!.prior, 1) }),
    lines: [
      'More matches ({recent} a month, from {prior}) but a worse close ({rel}). Quantity went up, focus went down.',
      'You match more and convert less. Spread thin?',
      'Busier inbox, fewer numbers: {rel}. Fewer chats at once might help.',
      'The funnel got wider and leakier this year.',
      'More conversations, less follow-through. {rel}.',
    ],
    women: [
      '{recent} matches a month, up from {prior}, but {rel} on numbers. More people, less effort from each.',
      'Your inbox got busier and your matches got lazier. {rel} on numbers.',
    ],
  },
  {
    id: 'fewer-matches-better-close',
    uses: ['matchesPerMonth', 'trend'],
    score: (r) => (r.trend && r.matchesPerMonth?.prior != null && r.trend.rel >= 0.15 && r.matchesPerMonth.recent <= r.matchesPerMonth.prior * 0.85 ? 0.6 : null),
    vars: (r) => ({ rel: signedPct(r.trend!.rel), recent: num(r.matchesPerMonth!.recent, 1), prior: num(r.matchesPerMonth!.prior, 1) }),
    lines: [
      'Fewer matches ({prior} to {recent} a month) and a better close ({rel}). Quality over quantity, and it shows.',
      'You match less and convert more. That’s the good kind of trade.',
      'A smaller inbox and a better hit rate: {rel}.',
      'Pickier, and better for it. {rel} on numbers.',
      'Less volume, more numbers per match.',
    ],
    women: [
      '{recent} matches a month, down from {prior}, and {rel} on numbers. You raised the bar and it worked.',
      'Fewer matches, better ones. {rel} on numbers.',
    ],
  },
  {
    id: 'even-and-closing',
    uses: ['funnel', 'balance'],
    score: (r) => (r.balance && r.funnel && r.balance.ratio >= 0.8 && r.balance.ratio <= 1.25 && r.funnel.numberRate >= 0.25 ? 0.4 + clamp(r.funnel.numberRate) : null),
    vars: (r) => ({ ratio: num(r.balance!.ratio, 1), num: pct(r.funnel!.numberRate) }),
    lines: [
      'Even chats ({ratio}×) and {num} ending in a number. That’s the shape of mutual interest.',
      'You match [his] energy and close {num} of the time. Textbook.',
      'Balanced conversations, strong results. Nothing to fix here.',
      'Message for message, then a number. {num}.',
      'Even exchanges, real numbers. This is the target everyone else is aiming for.',
    ],
    women: [
      'Even chats and {num} end in a number. You’ve found people who can hold a conversation.',
      'You both put in the same effort, and {num} of matches end in a number. Don’t settle for less than this.',
    ],
  },
  {
    id: 'ghost-and-opener',
    uses: ['lastWord', 'coldOpen'],
    score: (r) => (r.lastWord && r.coldOpen && r.lastWord.share <= 0.35 && r.coldOpen.pct >= 0.5 ? 0.45 + clamp(0.35 - r.lastWord.share) * 2 : null),
    vars: (r) => ({ hers: pct(1 - r.lastWord!.share), cold: pct(r.coldOpen!.pct) }),
    lines: [
      'Your openers get answered {cold} of the time, and then {hers} of chats end on [his] message. You start strong and drift.',
      'Good at starting, bad at finishing: {cold} replies, {hers} of chats left on [his] side.',
      '[He] [answers|answer] your opener and you eventually don’t answer [him]. {hers} of chats end that way.',
      'The opener works. The follow-through is where you go missing.',
      'You get the reply, then you get bored. {hers} of chats end on [him].',
    ],
    women: [
      '{cold} answer when you write first, and {hers} of chats end with you not replying. They got your attention and couldn’t keep it.',
      'You start it, [he] [answers|answer], you lose interest. {hers} of chats go that way.',
    ],
  },
  {
    id: 'roses-silent',
    uses: ['roses', 'likeComments'],
    score: (r) => (r.roses && r.likeComments && r.roses.commentPct < 0.25 && r.likeComments.share < 0.2 ? 0.4 + clamp(r.roses.perWeek / 3) : null),
    vars: (r) => ({ roses: int(r.roses!.n), rc: pct(r.roses!.commentPct), lc: pct(r.likeComments!.share) }),
    lines: [
      '{roses} roses with notes on only {rc}, likes with comments on {lc}. You make gestures without saying anything.',
      'Big gestures, no words. {rc} of roses and {lc} of likes say anything.',
      'A rose and a like do more when they come with a sentence. Yours rarely do.',
      'You send signals but not messages: {rc} of roses, {lc} of likes have a comment.',
      'Your roses and likes are quiet. Add a line and see what changes.',
    ],
    women: [
      '{rc} of your roses and {lc} of your likes come with a comment. You’re giving [him] very little to work with.',
      '{roses} roses, hardly a note between them. [He] [is|are] flattered and confused.',
    ],
  },
  {
    id: 'night-owl-best-late',
    uses: ['timing'],
    score: (r) => (r.timing?.best && r.timing.best.key === 'late' && r.timing.swipeStart >= 22 ? 0.5 : r.timing?.best && r.timing.best.key === 'late' && r.timing.swipeStart < 5 ? 0.5 : null),
    vars: (r) => ({ swipe: r.timing!.swipeWindow, best: pct(r.timing!.best!.rate) }),
    lines: [
      'You swipe {swipe} and your late-night openers get {best}. Night owls find each other.',
      'A late swiper whose late openers work best: {best}.',
      'After 10 p.m. is your time, and the data agrees.',
      'You and your best matches are up late.',
      'Late-night openers, {best} reply. Stay up.',
    ],
    women: [
      'Your late openers get {best}. Whatever you’re saying after 10 p.m., it works.',
      'You’re on {swipe}, and that’s when your openers land: {best}.',
    ],
  },
  {
    id: 'quiet-year',
    uses: ['matchesPerMonth', 'attendance'],
    score: (r) => (r.matchesPerMonth && r.matchesPerMonth.recent < 2 && r.attendance === null ? 0.4 : null),
    vars: (r) => ({ recent: num(r.matchesPerMonth!.recent, 1) }),
    lines: [
      '{recent} matches a month and no recent app activity. The account has been on pause.',
      'A quiet year: under two matches a month.',
      'The app hasn’t seen much of you lately.',
      'Low activity, low matches. A break, by the look of it.',
      'Barely there this year.',
    ],
    women: [
      '{recent} matches a month and hardly any time in the app. You’ve been busy living.',
      'Under two matches a month. You’re not looking very hard, and that’s fine.',
    ],
  },
  {
    id: 'closer-with-small-funnel',
    uses: ['funnel'],
    score: (r) => (r.funnel && r.funnel.likes < 1500 && r.funnel.numberRate >= 0.2 ? 0.55 + clamp(r.funnel.numberRate - 0.2) : null),
    vars: (r) => ({ likes: int(r.funnel!.likes), num: pct(r.funnel!.numberRate), numbers: int(r.funnel!.numbers) }),
    lines: [
      'Only {likes} likes ever, and {num} of matches became numbers. You don’t need volume.',
      'Small funnel, great close: {numbers} numbers from {likes} likes.',
      'You barely swipe and still close {num}. Selective works.',
      'Low effort at the top, high payoff at the bottom.',
      '{likes} likes. {numbers} numbers. Efficient by any standard.',
    ],
    women: [
      'You’ve sent {likes} likes in total, and {num} of matches ended in a number. Being picky works.',
      '{numbers} numbers from only {likes} likes. You don’t waste a like.',
    ],
  },
  {
    id: 'double-text-works-but-rare',
    uses: ['doubleText'],
    score: (r) => (r.doubleText?.reviveRate != null && r.doubleText.reviveRate >= 0.4 && r.doubleText.matchShare < 0.15 ? 0.45 : null),
    vars: (r) => ({ rev: pct(r.doubleText!.reviveRate), share: pct(r.doubleText!.matchShare) }),
    lines: [
      'Your follow-ups revive {rev} of stalled chats, and you only use them in {share} of chats. Nudge more.',
      'Double texting works for you ({rev}) and you barely do it.',
      'A tool that works {rev} of the time, used {share} of the time.',
      'Your nudges land. Send more of them.',
      'Stalled chats come back for you {rev} of the time. Don’t give up so fast.',
    ],
    women: [
      'You follow up in {share} of chats and {rev} of those messages get an answer. You could do it more.',
      '{rev} of your follow-ups get a reply. Some of the quiet ones were worth a second message.',
    ],
  },
  {
    id: 'carrying-but-converting',
    uses: ['funnel', 'balance'],
    score: (r) => (r.balance && r.funnel && r.balance.ratio >= 1.6 && r.funnel.numberRate >= 0.15 ? 0.45 : null),
    vars: (r) => ({ ratio: num(r.balance!.ratio, 1), num: pct(r.funnel!.numberRate) }),
    lines: [
      'You write {ratio}× what [he] [does|do] and still close {num}. You talk your way there.',
      'Heavy on your side, but it works: {num} end in a number.',
      'You’re the talker in most chats, and it pays off.',
      'Lopsided chats, good results. Your enthusiasm lands.',
      '{ratio}× the messages, {num} numbers. Effort rewarded.',
    ],
    women: [
      'You write {ratio}× as much and {num} of matches end in a number. They’re listening, at least.',
      'You do most of the talking, and {num} still end in a number. You must be good at it.',
    ],
  },
];

export type ComboLine = { id: string; text: string; score: number };

export function pickCombos(r: Results, seed: string, voice: Voice, max = 4): ComboLine[] {
  const out: ComboLine[] = [];
  for (const c of COMBOS) {
    let s: number | null;
    try {
      s = c.score(r);
    } catch {
      s = null;
    }
    if (s == null) continue;
    const lines = voice.women ? c.women : c.lines;
    const line = lines[hash(`${seed}:${c.id}`) % lines.length];
    out.push({ id: c.id, text: fill(speak(line, voice), c.vars(r)), score: s });
  }
  out.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  // Skip a rule that repeats a metric an earlier pick already leaned on.
  const seen = new Set<MetricId>();
  const picked: ComboLine[] = [];
  for (const c of out) {
    const uses = COMBOS.find((x) => x.id === c.id)!.uses;
    if (uses.some((u) => seen.has(u) && u !== 'funnel')) continue;
    uses.forEach((u) => seen.add(u));
    picked.push(c);
    if (picked.length === max) break;
  }
  return picked;
}
