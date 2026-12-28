import type { ByPeriodResult } from '../../metrics/byPeriod';
import type { FunnelResult } from '../../metrics/funnel';
import type { MatchesPerMonthResult } from '../../metrics/matchesPerMonth';
import type { MatchShapeResult } from '../../metrics/matchShape';
import type { PeriodTableResult } from '../../metrics/periodTable';
import { int, num, oneIn, pct } from '../format';
import { bank } from '../engine';

export const funnel = bank<FunnelResult>({
  label: 'Likes per number',
  figure: (r) => (r.likesPerNumber ? num(r.likesPerNumber, 0) : 'none yet'),
  vars: (r) => ({
    lpn: num(r.likesPerNumber, 0),
    likes: int(r.likes),
    matches: int(r.matches),
    mp100: num(r.matchesPer100Likes, 1),
    reply: pct(r.replyRate),
    numbers: int(r.numbers),
    numRate: pct(r.numberRate),
    oneIn: oneIn(r.numberRate),
    noReply: pct(1 - r.replyRate),
  }),
  tiers: [
    {
      when: (r) => r.numbers === 0,
      lines: [
        '{likes} likes, {matches} matches, zero numbers. The pipe has a leak right at the end.',
        'You can get matched. You can get replies. The number is the part that keeps not happening.',
        '{matches} matches and not one of them ended in digits. That is a pattern, not bad luck.',
        'Every conversation so far stopped one step short of a phone number.',
        'Zero numbers from {likes} likes. The funnel works until it matters.',
        '{reply} of matches replied, and none of those turned into a number. The ask is missing, or late.',
        'All of the hard parts are done. The last step is where it falls apart.',
        'Plenty of openings, no closings. {matches} matches, zero numbers.',
        'Hinge got you to {matches} matches. The number is still on you.',
        'If the goal is a date, the scoreboard says 0 so far.',
        'Nothing wrong with the top of the funnel. Look hard at how chats end.',
      ],
      women: [
        '{matches} matches and no numbers in either direction. Nobody has earned yours yet.',
        'No numbers swapped yet, from {matches} matches. You’re not handing yours to just anyone.',
      ],
    },
    {
      when: (r) => (r.likesPerNumber ?? Infinity) <= 60,
      lines: [
        'One number every {lpn} likes. Most people would trade swipes for that ratio.',
        '{lpn} likes per number is efficient. You are not spraying, you are aiming.',
        '{numbers} numbers from {likes} likes. Your likes are doing real work.',
        'A number for every {lpn} likes. That is a short walk for a phone number.',
        '{oneIn} matches ends in a number. That is a closer’s rate.',
        'At {lpn} likes a number, you could afford to be pickier and still come out ahead.',
        'The funnel narrows the way it should: {matches} matches, {numbers} numbers.',
        'Low effort in, numbers out. {lpn} likes for each one.',
        'Your matches don’t stall. {numRate} of them end with a number.',
        'The quiet flex: {numbers} numbers without burning through likes.',
        '{mp100} matches per 100 likes, and you convert them. Both halves are working.',
        'Whatever you are doing at the end of a chat, keep doing it.',
      ],
      women: [
        '{numbers} numbers swapped from {likes} likes. When you like someone, it goes somewhere.',
        'One number for every {lpn} likes. You pick well.',
        '{likes} likes, {numbers} numbers swapped. Your standards are doing their job.',
      ],
    },
    {
      when: (r) => (r.likesPerNumber ?? Infinity) <= 150,
      lines: [
        '{lpn} likes per number. Solid, with room at the top of the funnel.',
        '{numbers} numbers from {likes} likes. A respectable grind.',
        '{oneIn} matches ends in a number. Better than most, not yet effortless.',
        'The machine works: like, match, chat, number. It just takes {lpn} turns of the crank.',
        '{mp100} matches per 100 likes is where the cost sits. Once matched, you do fine.',
        'You reply-convert well enough. More matches per like would move this most.',
        'About {lpn} likes buys a number. Worth knowing before you spend another week swiping.',
        '{reply} of matches reply. The drop-off after that is where the next gains are.',
        'A steady pipeline: {matches} matches, {numbers} numbers, no single broken step.',
        'Not a hot streak, not a slump. {lpn} likes per number is a working rate.',
        'Your numbers come in at {numRate} of matches. Good, and fixable to better.',
      ],
      women: [
        'About {lpn} likes for each number swapped. You’re choosy, and it mostly pays.',
        '{numbers} numbers from {matches} matches. The rest didn’t make the cut, or didn’t ask.',
      ],
    },
    {
      when: (r) => (r.likesPerNumber ?? Infinity) <= 300,
      lines: [
        '{lpn} likes for every number. That is a lot of thumb for one phone number.',
        '{likes} likes to get {numbers} numbers. The grind is real.',
        'Each number costs about {lpn} likes. Time to find out which step is eating them.',
        'Only {oneIn} matches ends in a number. The middle of the funnel is leaking.',
        '{mp100} matches per 100 likes, then a steep drop. The work is after the match.',
        'You are paying in volume. {lpn} likes per number says the targeting could be tighter.',
        '{noReply} of matches never reply. That alone eats a big share of your likes.',
        'It works, slowly. {numbers} numbers is the payoff for {likes} likes.',
        'A long road to each number. Shortening it is mostly about who you like and what you say first.',
        'The funnel is wide at the top and thin at the bottom. {matches} matches, {numbers} numbers.',
        'At {lpn} likes a number, a few smarter likes beat a lot of fast ones.',
      ],
      women: [
        '{lpn} likes for each number swapped. A lot of people are getting a chance and wasting it.',
        '{matches} matches, {numbers} numbers. Plenty of interest, not much follow-through.',
      ],
    },
    {
      when: () => true,
      lines: [
        '{lpn} likes for one number. That is a part-time job with very low pay.',
        '{likes} likes, {numbers} numbers. The math is not on your side yet.',
        'One number per {lpn} likes. Somewhere in the funnel, something is broken.',
        '{oneIn} matches ends in a number. Most of them stall long before that.',
        'You are swiping like it is free. It costs about {lpn} likes a number.',
        'High volume, low yield. Fewer, better likes would probably beat this.',
        '{mp100} matches per 100 likes and {numRate} of those convert. Both need work.',
        'This much effort deserves a better return than {numbers} numbers.',
        'If likes were money, each number would be very expensive.',
        'The funnel is doing what funnels do, a bit too enthusiastically.',
        '{noReply} of matches go silent before saying anything. That is where to start.',
        'The numbers exist, they are just rare. {numbers} from {likes} likes.',
      ],
      women: [
        '{lpn} likes per number. You’re not too picky. They’re too slow.',
        '{numbers} numbers from {matches} matches. That’s a lot of small talk for not much.',
      ],
    },
  ],
});

export const matchShape = bank<MatchShapeResult>({
  label: 'Typical chat',
  figure: (r) => (r.medianMsgs === 1 ? '1 message' : `${num(r.medianMsgs, 0)} messages`),
  vars: (r) => ({
    dead: pct(r.deadShare),
    alive: pct(1 - r.deadShare),
    med: num(r.medianMsgs, 0),
    ten: pct(r.share10plus),
    sameDay: pct(r.sameDayShare),
    week: pct(r.weekPlusShare),
    sent: num(r.sentPerMatch, 1),
    recv: num(r.recvPerMatch, 1),
    herFirst: pct(r.herFirstShare),
  }),
  tiers: [
    {
      when: (r) => r.deadShare >= 0.6,
      lines: [
        '{dead} of your matches never sent a single message back. The inbox is mostly echo.',
        'Most matches are silent ones: {dead} never wrote back.',
        'The median chat is {med} messages, and most of those are yours.',
        '{dead} dead on arrival. Matching is not the same as being chosen.',
        'More than half your matches are just names in a list. {dead} never replied.',
        'You send {sent} messages a match and get {recv} back. The gap is the story.',
        'A match list full of people who never said hi. {dead} of them.',
        'Only {alive} of matches ever replied. Every other match was a coin you never got to flip.',
        'Most chats are monologues. {dead} never got a response.',
        'Your matches tend to go quiet before they start. {dead} never wrote at all.',
        'Silence is the most common outcome here, at {dead}.',
      ],
      women: [
        '{dead} of your matches never wrote to you. They swiped, matched and forgot how to type.',
        '{dead} of matches never said a word. A match is not a conversation.',
      ],
    },
    {
      when: (r) => r.share10plus >= 0.35,
      lines: [
        '{ten} of your chats pass ten messages. You can keep a conversation going.',
        'Your chats have legs: {ten} reach double digits.',
        'Median chat: {med} messages. People stick around to talk to you.',
        'Long conversations are normal for you. {ten} go past ten messages.',
        '{week} of chats are still going a week later. That is patience on both sides.',
        'When [he] [replies|reply], it turns into a real exchange. {recv} messages back per match on average.',
        'Talking is not the problem. {ten} of chats run long.',
        'Your matches don’t fizzle; they linger. Maybe too long, if no one asks.',
        'A chatty match list. {med} messages is your typical conversation.',
        'Conversations last here. {week} still alive after a week.',
        'You keep chats alive past the small talk {ten} of the time.',
      ],
      women: [
        '{ten} of your chats pass ten messages. People want to keep talking to you.',
        'Your typical chat runs {med} messages. You’re good company, even on Hinge.',
      ],
    },
    {
      when: (r) => r.sameDayShare >= 0.6,
      lines: [
        '{sameDay} of chats begin and end on the same day. Fast starts, fast exits.',
        'Most chats are one-day events: {sameDay} never see a second morning.',
        'Your conversations burn bright and short. {sameDay} done within 24 hours.',
        'Same-day chats make up {sameDay}. The second day is where things die.',
        'Day two is a cliff. {sameDay} of chats don’t survive it.',
        'Quick bursts, then nothing. {sameDay} of chats last under a day.',
        'Your chats rarely make it to tomorrow. Only {week} last a week.',
        'A lot of first dates with the inbox, few second ones. {sameDay} same-day.',
        'The typical chat is {med} messages and over by bedtime.',
        'Most chats end the day they start, at {sameDay}.',
        'If a chat is going to work, it seems to work on day one.',
      ],
      women: [
        '{sameDay} of chats are over the day they start. You work out who’s boring quickly.',
        '{sameDay} of your chats don’t see a second day. You don’t drag things out.',
      ],
    },
    {
      when: (r) => r.sentPerMatch > r.recvPerMatch * 1.5,
      lines: [
        'You send {sent} messages per match and get {recv}. You are doing most of the talking.',
        '{sent} out, {recv} back per match. The conversation leans your way.',
        'Your side of the chat is heavier: {sent} versus {recv} per match.',
        'You write more than you read. {sent} to {recv} per match.',
        'Average match: you {sent} messages, [him] {recv}. That is effort, not momentum.',
        'More sent than received, consistently. {sent} to {recv}.',
        'You keep chats alive single-handedly more often than not.',
        'The typical chat is {med} messages, and you wrote most of them.',
        'You put in {sent} messages per match. [He] [puts|put] in {recv}.',
        'Your typing outpaces [his] replies by a clear margin.',
        'You carry the volume. {sent} to {recv}.',
      ],
      women: [
        'You send {sent} messages per match and get {recv} back. Hold out for someone who asks a question.',
        '{sent} from you, {recv} from [him]. You’re hosting this conversation.',
      ],
    },
    {
      when: () => true,
      lines: [
        'Median chat: {med} messages. Short enough to stay light, long enough to go somewhere.',
        '{alive} of matches replied at least once. A normal, healthy inbox.',
        '{ten} of chats go past ten messages. A fair share of real conversations.',
        'A typical chat runs {med} messages, about evenly split.',
        'Nothing extreme here: {dead} silent, {ten} long, the rest in between.',
        '{sent} sent and {recv} received per match. You meet [him] halfway.',
        'Your chats are about average length, which is fine. Length isn’t the goal.',
        'A balanced inbox. Some silence, some long talks, mostly in between.',
        '{week} of chats are still active after a week. Slow burns exist here.',
        'The shape of a working inbox: {dead} silent, {med} messages typical.',
        '[He] [opens|open] {herFirst} of chats, and they tend to run {med} messages.',
      ],
      women: [
        '{med} messages is your typical chat. Enough to tell.',
        '{ten} of chats pass ten messages. The others told you what you needed sooner.',
        '{dead} of matches never wrote back. The rest at least tried.',
      ],
    },
  ],
});

export const matchesPerMonth = bank<MatchesPerMonthResult>({
  label: 'Matches a month',
  figure: (r) => num(r.recent, 1),
  vars: (r) => ({
    recent: num(r.recent, 1),
    prior: num(r.prior, 1),
    recentCount: int(r.recentCount),
    priorCount: int(r.priorCount),
    change: r.prior ? `${Math.round(((r.recent - r.prior) / r.prior) * 100)}%` : '',
    weekly: num(r.recent / 4.33, 1),
  }),
  tiers: [
    {
      when: (r) => r.recentCount === 0,
      lines: [
        'No matches in the last 12 months. The account has been resting.',
        'Zero matches this year. Either you paused, or the profile did.',
        'A quiet year: no new matches since this time last year.',
        'The last 12 months produced nothing. Last year produced {priorCount}.',
        'You haven’t matched with anyone in a year.',
        'Nothing new in 12 months. The old chats are all there is.',
        'A full year without a match. Something stopped working, or you stopped.',
        'Dormant. {priorCount} matches the year before, none since.',
        'The match counter has not moved in 12 months.',
        'Hinge has been very quiet for a year.',
      ],
      women: [
        'No matches in 12 months. You had better things to do.',
        'A full year without a match. Either you took a break or you deserved one.',
      ],
    },
    {
      when: (r) => r.prior !== null && r.prior > 0 && r.recent >= r.prior * 1.3,
      lines: [
        '{recent} matches a month, up from {prior}. Something changed, and it worked.',
        'Up {change} on last year. The profile is landing better.',
        '{recentCount} matches this year against {priorCount} the year before.',
        'You are matching more than you used to: {recent} a month now.',
        'This year is a clear step up: {prior} to {recent} a month.',
        'More matches, same app. Whatever you changed, keep it.',
        'Matches climbed {change} year over year.',
        'The match rate is moving the right way, {prior} to {recent} a month.',
        'You get about {weekly} matches a week now. Last year was slower.',
        'A better year at the top of the funnel: {recentCount} matches.',
        'Up and to the right: {recent} a month, from {prior}.',
      ],
      women: [
        '{recent} matches a month, up from {prior}. You’re in demand.',
        '{recentCount} matches this year, {priorCount} the year before. Whatever you changed, they noticed.',
      ],
    },
    {
      when: (r) => r.prior !== null && r.prior > 0 && r.recent <= r.prior * 0.7,
      lines: [
        'Down to {recent} matches a month, from {prior}. The well is drying a bit.',
        'Matches fell {change} from last year.',
        '{recentCount} matches this year, {priorCount} the year before. The trend is down.',
        'Fewer matches than last year: {prior} a month then, {recent} now.',
        'The match rate slipped from {prior} to {recent} a month.',
        'A slower year: {recentCount} matches against {priorCount}.',
        'You match less than you used to. Profile fatigue, or swiping less?',
        'Matches dropped {change}. Worth checking whether likes dropped too.',
        'Last year was busier. {prior} matches a month then, {recent} now.',
        'The top of the funnel is narrowing: {recent} matches a month.',
        'Something cooled. {change} in matches year over year.',
      ],
      women: [
        '{recent} matches a month, down from {prior}. You may just be done saying yes to everyone.',
        '{recentCount} matches this year, {priorCount} last year. A shorter list is easier to read.',
      ],
    },
    {
      when: (r) => r.prior === null,
      lines: [
        '{recent} matches a month in your first stretch on the app.',
        'About {weekly} matches a week so far. No earlier year to compare with yet.',
        '{recentCount} matches in the last 12 months. That is your baseline.',
        'A first year of {recent} matches a month. Next year gets compared to this.',
        'You are averaging {recent} matches a month since joining.',
        'Your history is too short for a trend. {recentCount} matches so far.',
        '{recent} a month is the number to beat next year.',
        'Steady start: about {weekly} new matches a week.',
        'Matches arrive at {recent} a month. Too early to call a direction.',
        'Year one: {recentCount} matches.',
        'The baseline is set at {recent} matches a month.',
      ],
      women: [
        '{recent} matches a month so far. Your inbox is just getting started.',
        '{recentCount} matches in your first year. Next year has something to beat.',
      ],
    },
    {
      when: () => true,
      lines: [
        '{recent} matches a month, close to last year’s {prior}. Steady.',
        'Matches are flat: {prior} then, {recent} now.',
        'Same pace as last year, about {weekly} matches a week.',
        'You match as often as you did a year ago. Consistency, or a plateau.',
        '{recentCount} matches this year, {priorCount} last year. No real change.',
        'Holding steady at {recent} a month.',
        'The match rate isn’t going anywhere, up or down.',
        'A level year: {recent} matches a month, give or take.',
        'Year over year, matches are basically unchanged.',
        'Stable top of funnel. Any gains will have to come later in the chat.',
        'Same volume as last year. Whether that is good depends on what happens after.',
      ],
      women: [
        'About {weekly} matches a week, same as last year. The supply is steady. The quality is another question.',
        '{recent} matches a month, {prior} last year. Your appeal hasn’t moved.',
      ],
    },
  ],
});

export const periodTable = bank<PeriodTableResult>({
  label: 'This year vs. before',
  figure: (r) => `${pct(r.latest.numberRate)} vs ${pct(r.earlier.numberRate)}`,
  vars: (r) => ({
    latestNum: pct(r.latest.numberRate),
    earlierNum: pct(r.earlier.numberRate),
    latestReply: pct(r.latest.replyRate),
    earlierReply: pct(r.earlier.replyRate),
    latestTen: pct(r.latest.tenPlusRate),
    earlierTen: pct(r.earlier.tenPlusRate),
    latestMatches: int(r.latest.matches),
    earlierMatches: int(r.earlier.matches),
    allNum: pct(r.all.numberRate),
  }),
  tiers: [
    {
      when: (r) => r.latest.numberRate === null || r.earlier.numberRate === null,
      lines: [
        'Not enough matches on one side of the line to compare this year with before.',
        'Overall, {allNum} of matches ended in a number. The split by year is too thin to read.',
        'One period has too few matches to rate. The all-time number rate is {allNum}.',
        'Ask again next year; one side of the comparison is still too small.',
        '{latestMatches} matches this year, {earlierMatches} before. Too lopsided to compare rates.',
        'The all-time view is the reliable one here: {allNum} ended in a number.',
        'Most of your history sits on one side of the 12-month line.',
        'Comparison pending. The sample on one side is under the minimum.',
        'All-time number rate: {allNum}. The yearly split will fill in.',
        'Too few matches to split fairly. The total tells the story for now.',
      ],
      women: [
        'One of these periods has too few matches to judge. All time, {allNum} of matches ended in a number.',
        'Too little on one side to compare the years. You can’t rush good data.',
      ],
    },
    {
      when: (r) => r.latest.numberRate! >= r.earlier.numberRate! + 0.05,
      lines: [
        '{latestNum} of this year’s matches ended in a number, up from {earlierNum}. You got better.',
        'This year beats before on the stat that matters: {earlierNum} to {latestNum}.',
        'Your number rate climbed to {latestNum}. Learned something, clearly.',
        'Better closer than you used to be: {latestNum} now, {earlierNum} before.',
        'The recent you converts better than the earlier you.',
        'Number rate up from {earlierNum} to {latestNum}. Same app, sharper player.',
        'Year over year, more chats turn into numbers.',
        'This year’s matches go further: {latestTen} pass ten messages, against {earlierTen}.',
        'An improving record. {latestNum} of recent matches ended in a number.',
        'Practice is paying off. {earlierNum} became {latestNum}.',
        'This is the year the endings got better.',
      ],
      women: [
        '{latestNum} of this year’s matches ended in numbers, up from {earlierNum}. You’re choosing better.',
        '{earlierNum} before, {latestNum} now. Your matches learned to follow through.',
      ],
    },
    {
      when: (r) => r.latest.numberRate! <= r.earlier.numberRate! - 0.05,
      lines: [
        'Your number rate fell from {earlierNum} to {latestNum} this year.',
        'Earlier you closed better: {earlierNum} then, {latestNum} now.',
        'Recent matches convert worse than old ones. {latestNum} against {earlierNum}.',
        'Something slipped this year. Fewer chats end in a number.',
        'Number rate down from {earlierNum} to {latestNum}. Worth figuring out what changed.',
        'The old playbook worked better: {earlierNum} versus {latestNum}.',
        'This year’s chats stall sooner. {latestTen} pass ten messages, down from {earlierTen}.',
        'You are getting matches, but they end in numbers less often than they used to.',
        'Rust, fatigue, or a new crowd. Either way, {latestNum} is down from {earlierNum}.',
        'A step back this year at the end of the funnel.',
        'Before: {earlierNum}. Now: {latestNum}. The difference is real.',
      ],
      women: [
        '{latestNum} of this year’s matches ended in numbers, down from {earlierNum}. Slim pickings.',
        '{earlierNum} used to end in a number. Now it’s {latestNum}. They’ve gotten worse at earning one.',
      ],
    },
    {
      when: (r) => r.latest.replyRate !== null && r.earlier.replyRate !== null && r.latest.replyRate - r.earlier.replyRate >= 0.08,
      lines: [
        'More matches reply now: {latestReply}, up from {earlierReply}. Numbers haven’t caught up.',
        'Replies climbed from {earlierReply} to {latestReply}. The next step is turning them into numbers.',
        'This year more people write back, at the same {latestNum} number rate.',
        'Better openings this year, same endings.',
        'Reply rate up, number rate flat. The middle of the chat is the place to look.',
        '{latestReply} reply now. A better start that hasn’t paid out yet.',
        'You get answered more than you did. The close is unchanged at {latestNum}.',
        'Openers improved. Closers didn’t, yet.',
        'More replies, same number rate. Half a step forward.',
        'Matches respond more this year: {earlierReply} to {latestReply}.',
      ],
      women: [
        '{latestReply} of matches write back now, up from {earlierReply}. Now they need a plan.',
        'More of your matches reply this year, {latestReply}. They still take as long to do anything about it.',
      ],
    },
    {
      when: () => true,
      lines: [
        'This year looks like the years before: {latestNum} ended in a number, against {earlierNum}.',
        'Consistent. Your number rate barely moved, {earlierNum} to {latestNum}.',
        'No real change year over year. Same habits, same results.',
        'Recent matches behave like old ones. {latestReply} reply, {latestNum} convert.',
        'Stable across time. Whatever you do, you do it reliably.',
        'Same rates, different year. {latestNum} of this year’s matches ended in a number.',
        'The before and after columns look nearly identical.',
        'Flat year over year. Improvement will need a deliberate change.',
        'You are the same player you were a year ago, statistically.',
        'Number rate steady around {allNum}.',
        'This year and last year are close enough to call a tie.',
      ],
      women: [
        'New faces, much the same pace: {latestNum} ended in a number this year, {earlierNum} before.',
        '{latestNum} of matches ended in a number this year, {earlierNum} before. Not enough of a change to read into.',
      ],
    },
  ],
});

type Q = ByPeriodResult['quarters'][number];
const rated = (r: ByPeriodResult) => r.quarters.filter((q) => q.matches >= 5 && q.numberRate !== null);
const bestQ = (r: ByPeriodResult): Q | null => [...rated(r)].sort((a, b) => b.numberRate! - a.numberRate! || b.matches - a.matches)[0] ?? null;
const worstQ = (r: ByPeriodResult): Q | null => [...rated(r).filter((q) => !q.partial)].sort((a, b) => a.numberRate! - b.numberRate! || b.matches - a.matches)[0] ?? null;
const busiestQ = (r: ByPeriodResult): Q => [...r.quarters].sort((a, b) => b.matches - a.matches)[0];
/** Empty quarters after the first one with a match: breaks, not the time before joining. */
const emptyQs = (r: ByPeriodResult) => {
  const first = r.quarters.findIndex((q) => q.matches > 0);
  return first < 0 ? 0 : r.quarters.slice(first).filter((q) => q.matches === 0).length;
};

export const byPeriod = bank<ByPeriodResult>({
  label: 'Best quarter',
  figure: (r) => bestQ(r)?.label ?? busiestQ(r).label,
  vars: (r) => {
    const b = bestQ(r);
    const w = worstQ(r);
    const busy = busiestQ(r);
    return {
      best: b?.label ?? '–',
      bestRate: pct(b?.numberRate),
      bestNumbers: int(b?.numbers),
      worst: w?.label ?? '–',
      worstRate: pct(w?.numberRate),
      busy: busy.label,
      busyMatches: int(busy.matches),
      empty: emptyQs(r),
      quarters: r.quarters.length,
      years: r.years.length,
    };
  },
  tiers: [
    {
      when: (r) => emptyQs(r) >= 3,
      lines: [
        '{empty} of the last {quarters} quarters had no matches at all. You come and go.',
        'An on-again, off-again user: {empty} empty quarters out of {quarters}.',
        'Your history has gaps. {empty} quarters with zero matches.',
        'Breaks are part of your pattern. {empty} quarters sat empty.',
        'You use the app in seasons. {busy} was the busiest, with {busyMatches} matches.',
        '{empty} silent quarters. Each comeback starts the profile from cold.',
        'Bursts and breaks. The bursts peak around {busy}.',
        'The app is something you return to, not something you live on. {empty} empty quarters.',
        'A seasonal swiper. Several quarters off, then {busyMatches} matches in {busy}.',
        'You take long breaks, which may be the healthiest stat on this page.',
      ],
      women: [
        '{empty} quarters without a match. You leave when you’ve had enough, which is healthy.',
        'You’ve taken {empty} quarters off. Hinge was still here when you got back.',
      ],
    },
    {
      when: (r) => bestQ(r) !== null && bestQ(r)!.label === r.quarters[r.quarters.length - 1].label,
      lines: [
        'Your best quarter is the one you are in: {best}, at {bestRate}.',
        'Peaking now. {best} has your highest number rate on record.',
        'The current quarter, {best}, is your best yet.',
        'Right now is the high point: {bestRate} of matches ending in a number.',
        'You saved your best for {best}.',
        'Momentum is current, not historical. {best} leads.',
        'The most recent quarter outperforms every earlier one.',
        '{best} is your best quarter, and it’s not over yet.',
        'Best results ever, this quarter. Ride it.',
        'Current form: the best it has been. {bestRate} in {best}.',
      ],
      women: [
        '{best} is your best quarter yet, and you’re in it. {bestRate} of matches ended in a number.',
        'You’re having your best quarter right now: {bestRate} in {best}.',
      ],
    },
    {
      when: (r) => bestQ(r) !== null && worstQ(r) !== null && bestQ(r)!.numberRate! - worstQ(r)!.numberRate! >= 0.15,
      lines: [
        '{best} was your peak at {bestRate}. {worst} was the low, at {worstRate}.',
        'Big swings between quarters: {bestRate} in {best}, {worstRate} in {worst}.',
        'Your results move with the seasons. Best: {best}. Worst: {worst}.',
        'Some quarters you are on fire, some you aren’t. {best} versus {worst}.',
        '{best} produced {bestNumbers} numbers. {worst} barely produced any.',
        'The gap between your best and worst quarter is {bestRate} to {worstRate}.',
        'Streaky. {best} was a high; {worst} was not.',
        'What were you doing in {best}? Do more of that.',
        'Your best quarter beats your worst by a wide margin.',
        'Hot and cold: {best} at {bestRate}, {worst} at {worstRate}.',
        '{worst} was rough. {best} made up for it.',
      ],
      women: [
        '{best} was a good one: {bestRate} ended in a number. {worst} managed {worstRate}.',
        'In {best}, {bestRate} of matches ended in a number. In {worst}, {worstRate}. Some seasons are just worse.',
      ],
    },
    {
      when: (r) => bestQ(r) !== null,
      lines: [
        'Fairly even across quarters. {best} edged out the rest at {bestRate}.',
        'No wild swings. {best} was a little better than the rest.',
        'Steady quarter to quarter, with {best} on top.',
        'You perform about the same every season. {best} leads by a nose.',
        'Consistency across quarters. Best: {best}, at {bestRate}.',
        '{best} is your best quarter, but not by much.',
        'Your quarters look alike. That is either discipline or a rut.',
        'The quarterly chart is mostly flat, with a small bump in {best}.',
        '{busy} was busiest, {best} was best. Not always the same quarter.',
        'Small differences between quarters. {best} came out ahead.',
      ],
      women: [
        '{best} was slightly better than the rest, at {bestRate}. You’re the same catch all year.',
        'No bad quarters to speak of. {best} came out on top.',
      ],
    },
    {
      when: () => true,
      lines: [
        'No single quarter has enough matches to rate on its own yet.',
        '{busy} was the busiest quarter, with {busyMatches} matches.',
        'Matches are spread thin across quarters. {busy} leads on volume.',
        'Too few matches per quarter to compare rates. {busy} had the most.',
        'Quarter by quarter, the samples are small. {busy} was the busiest.',
        'The quarterly view needs more matches to say much.',
        'Volume peaked in {busy}. Rates will come with more data.',
        '{years} years of data, sliced too thin to compare quarters.',
        'Each quarter is a small sample. The yearly view is more reliable.',
        'Busiest quarter: {busy}. Best quarter: not enough data to say.',
      ],
      women: [
        '{busy} was your busiest quarter, with {busyMatches} matches. Too few in the others to compare.',
        'You were most popular in {busy}: {busyMatches} matches.',
      ],
    },
  ],
});
