const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const { SPONSOR_STORIES, SPONSOR_HOME, sponsorOutcomeLetter } = loadTs('src/app/domain/sponsor-stories.ts');
const engine = loadTs('src/app/domain/storylines.ts');
const facts = { name: 'Apex Dynamics', satisfaction: 40, payment: 1_000_000, place: 8, hardPlace: 5, canEase: true, amount: 2_000_000, more: 3_000_000, stake: 1_000_000, raises: true, driver: 'Alex Example', race: 'British', brokenYear: 0, keptYear: 0 };
const every = [...Array(100).keys()];
const paths = (story, cause, f) => [...story.options(cause, f).map(item => item.key), 'silence'].flatMap(key => { const reply = story.reply?.(cause, [key], f); return reply ? [...reply.options.map(item => [key, item.key]), [key, 'silence']] : [[key]]; });

test('there are four sponsor stories, and every ending can happen', () => {
  assert.deepEqual(Object.keys(SPONSOR_STORIES).sort(), ['sponsor-driver', 'sponsor-race', 'sponsor-results', 'sponsor-scandal']);
  for (const [kind, story] of Object.entries(SPONSOR_STORIES)) {
    const seen = new Set();
    for (const cause of Object.keys(story.causes)) for (const answers of paths(story, cause, facts)) for (const roll of every) seen.add(story.ending(cause, answers, facts, roll));
    assert.deepEqual([...seen].sort(), Object.keys(story.endings).sort(), kind);
  }
});

test('every sponsor mail has three complete versions with a subject', () => {
  const check = (parts, where) => { for (const [index, part] of parts.entries()) {
    assert.equal(new Set(part.versions.map(item => item.body)).size, 3, `${where} ${part.key}`);
    for (const version of part.versions) { if (!index) assert.ok(version.subject, part.key); assert.doesNotMatch(`${version.subject ?? ''} ${version.body}`, /undefined|NaN|null|\b(she|her)\b|—|€0(?!\.\d)|€0\.0+m/i, part.key); }
  } };
  for (const [kind, story] of Object.entries(SPONSOR_STORIES)) for (const cause of Object.keys(story.causes)) for (const extra of [{}, { brokenYear: 2027 }, { keptYear: 2027 }, { raises: false }]) {
    const f = { ...facts, ...extra };
    check(story.opening(cause, f), kind);
    for (const ending of Object.keys(story.endings)) check(story.letter(cause, ending, f), kind);
    for (const { key } of story.options(cause, f)) { const reply = story.reply?.(cause, [key], f); if (reply) check(reply.letter, kind); }
  }
  for (const outcome of ['result-kept', 'result-broken', 'driver-kept', 'driver-broken', 'driver-gone', 'race-kept', 'race-lost']) for (const stake of [0, 500_000]) check(sponsorOutcomeLetter(outcome, { place: 8, amount: 2_000_000, stake, subject: 'British' }), outcome);
});

test('agreements with sponsors survive saving', () => {
  const promises = [{ person: 'Apex Dynamics', type: 'sponsor-race', text: 'x', year: 2027, dueRace: 0, amount: 2_000_000, status: 'open', area: 'British', place: 4, stake: 500_000 }];
  assert.deepEqual(JSON.parse(JSON.stringify(engine.restoreStorylines({ ...engine.emptyStorylines(), promises }).promises)), promises);
});

// ---- In the game --------------------------------------------------------------------------------------------

const base = newCareer('Williams', 11, 2027);
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 200;
base.startStory = () => false; base.startCarStory = base.startOwnerStory = base.startStaffStory = base.startSponsorStory = () => false;
for (let round = 0; round < 6; round++) startNextRace(base, true);
for (const key of ['startStory', 'startCarStory', 'startOwnerStory', 'startStaffStory', 'startSponsorStory', 'save']) delete base[key];
Object.assign(base.storylines, { running: [], past: [], promises: [], effects: [], lastStart: null });
saveForReal(base);

const NAME = 'Titan Materials';
/** Six races done, one partner who is content and whose home race is five races away. */
function career(more = {}) {
  const game = reopen(base);
  game.save = () => {};
  Object.assign(game, { careerBudget: 60_000_000, boardConfidence: 80, sponsorDynamicEvents: [], sponsorReputation: 50, teamReputation: 50 });
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  game.sponsorContracts = [{ id: 'deal-1', name: NAME, tier: 'title', termRaces: 12, remainingRaces: 12, basePayment: 1_000_000, target: 'podium', performanceBonus: 500_000, negotiated: true, satisfaction: 70, consecutiveMisses: 0, ...more }];
  game.titleSponsorId = 'deal-1';
  return game;
}
const deal = game => game.sponsorDealOf(NAME);
const mailOf = game => game.careerMail.find(mail => mail.id === game.storylines.running[0]?.mailId);
const options = game => mailOf(game).action.options.map(item => item.key);
const wait = (game, days = 5) => { for (let i = 0; i < days; i++) { const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); } };
const answer = (game, key) => { game.answerStory(mailOf(game).id, key); wait(game); };
const ended = game => game.storylines.past.at(-1)?.ending;
/** Plays the answers and gives how it ended. */
function finish(game, kind, answers, roll = 0) { assert.ok(game.startStory('', kind), `${kind} starts`); game.storyRoll = () => roll; for (const key of answers) answer(game, key); return ended(game); }
/** One race further, with this best place for the team. */
function race(game, place) { const last = game.completedRaces.at(-1), next = game.calendar[game.completedRaces.length]; game.completedRaces.push({ ...last, name: next.name, round: last.round + 1, fantasyResults: [{ ...last.fantasyResults[0], status: 'Finished', position: place }] }); game.hash = () => 1; game.updateStoriesAfterRace(); delete game.hash; }
const agreed = game => game.openSponsorAgreements()[0];

test('every country in the list is on the calendar, and every brand has one', () => {
  const game = career(), countries = game.calendar.map(item => item.country);
  assert.deepEqual(Object.keys(SPONSOR_HOME).sort(), [...game.sponsorNamePool].sort());
  for (const [brand, country] of Object.entries(SPONSOR_HOME)) assert.ok(countries.includes(country), brand);
});

test('a sponsor writes only when there is a reason', () => {
  assert.ok(!career().startStory('', 'sponsor-results'), 'content');
  assert.ok(career({ consecutiveMisses: 3 }).startStory('', 'sponsor-results'));
  assert.ok(career({ satisfaction: 20 }).startStory('', 'sponsor-results'));
  assert.ok(!career({ remainingRaces: 4 }).startStory('', 'sponsor-scandal'), 'the contract is almost over');
  const busy = career(); busy.sponsorDynamicEvents = [{ brand: NAME, status: 'pending' }]; assert.ok(!busy.startStory('', 'sponsor-scandal'));
  assert.ok(!career().startStory('', 'sponsor-driver'), 'both drivers have a contract');
});

test('unhappy: every answer changes the contract as it says', () => {
  const cheaper = career({ consecutiveMisses: 3 }); assert.equal(finish(cheaper, 'sponsor-results', ['discount']), 'cheaper'); assert.equal(deal(cheaper).basePayment, 800_000); assert.equal(deal(cheaper).consecutiveMisses, 0);
  const eased = career({ consecutiveMisses: 3 }); assert.equal(finish(eased, 'sponsor-results', ['ease']), 'eased'); assert.equal(deal(eased).target, 'top5'); assert.equal(deal(eased).performanceBonus, 300_000);
  const easy = career({ consecutiveMisses: 3, target: 'points' }); easy.startStory('', 'sponsor-results'); assert.ok(!options(easy).includes('ease'));
  const out = career({ consecutiveMisses: 3 }), budget = out.careerBudget; assert.equal(finish(out, 'sponsor-results', ['firm', 'release']), 'leaves'); assert.equal(deal(out), undefined); assert.equal(out.careerBudget, budget); assert.equal(out.titleSponsorId, '');
  const held = career({ consecutiveMisses: 3 }), before = held.careerBudget; assert.equal(finish(held, 'sponsor-results', ['firm', 'firm'], 0), 'leaves'); assert.equal(held.careerBudget, before + 2_000_000, 'they pay two races');
  const stays = career({ consecutiveMisses: 3 }); assert.equal(finish(stays, 'sponsor-results', ['firm', 'firm'], 99), 'stays'); assert.ok(deal(stays));
});

test('unhappy: a promised result is kept or broken by the races', () => {
  const kept = career({ consecutiveMisses: 3 }); assert.equal(finish(kept, 'sponsor-results', ['promise']), 'promised'); const place = agreed(kept).place;
  race(kept, place + 1); assert.equal(agreed(kept).status, 'open'); race(kept, place); assert.equal(kept.storylines.promises[0].status, 'kept'); assert.ok(deal(kept));
  const broken = career({ consecutiveMisses: 3 }); finish(broken, 'sponsor-results', ['promise']); for (let i = 0; i < 4; i++) race(broken, 20); assert.equal(broken.storylines.promises[0].status, 'broken'); assert.equal(deal(broken), undefined);
  const gone = career({ consecutiveMisses: 3 }); finish(gone, 'sponsor-results', ['promise']); gone.sponsorContracts = []; const mails = gone.careerMail.length; for (let i = 0; i < 4; i++) race(gone, 20); assert.equal(gone.storylines.promises.length, 0); assert.equal(gone.careerMail.length, mails, 'no goodbye from somebody who has left');
});

test('unhappy: they do not leave while they wait for your answer', () => {
  const leaves = asked => { const game = career({ consecutiveMisses: 3, satisfaction: 10 }); if (asked) game.startStory('', 'sponsor-results'); game.settleSponsorContracts({ ...game.completedRaces.at(-1), fantasyResults: [] }); return !deal(game); };
  assert.ok(leaves(false)); assert.ok(!leaves(true));
});

test('scandal: standing by them is a gamble, a break costs money and the end costs a partner', () => {
  const good = career(); assert.equal(finish(good, 'sponsor-scandal', ['keep'], 99), 'over'); assert.equal(deal(good).basePayment, 1_100_000);
  const bad = career(); assert.equal(finish(bad, 'sponsor-scandal', ['keep'], 0), 'damage'); assert.equal(bad.sponsorReputation, 38); assert.equal(bad.teamReputation, 47);
  const pause = career(), budget = pause.careerBudget; pause.startStory('', 'sponsor-scandal'); assert.equal(mailOf(pause).sender, 'Commercial director'); answer(pause, 'pause'); assert.equal(pause.careerBudget, budget - 2_000_000); answer(pause, 'back'); assert.equal(ended(pause), 'returned');
  const end = career(); assert.equal(finish(end, 'sponsor-scandal', ['end']), 'ended'); assert.equal(deal(end), undefined);
  const poor = career(); poor.careerBudget = 100_000; poor.startStory('', 'sponsor-scandal'); poor.answerStory(mailOf(poor).id, 'pause'); assert.ok(!mailOf(poor).action.resolved); assert.equal(poor.careerBudget, 100_000);
});

test('one race: the bonus is paid at that race only, and a lost bet costs money', () => {
  const start = () => { const game = career(); game.startStory('', 'sponsor-race'); return game; };
  const game = start(), story = game.storylines.running[0]; assert.equal(story.cause, 'home'); assert.equal(story.about, 'Austrian');
  answer(game, 'accept'); const budget = game.careerBudget, place = agreed(game).place;
  while (game.calendar[game.completedRaces.length].name !== 'Austrian') race(game, 1);
  assert.equal(game.careerBudget, budget, 'not before that race'); game.sponsorContracts = game.sponsorContracts.map(item => ({ ...item, remainingRaces: 1 }));
  race(game, place); assert.equal(game.careerBudget, budget + 2_000_000);
  const bet = start(); bet.storyRoll = () => 0; answer(bet, 'double'); assert.equal(ended(bet), 'raised'); const before = bet.careerBudget, { stake, amount } = agreed(bet); assert.equal(amount, 4_000_000); assert.ok(stake > 0);
  for (let i = 0; i < 5; i++) race(bet, 20); assert.equal(bet.careerBudget, before - stake); assert.equal(bet.storylines.promises.length, 0, 'a lost bet is no broken promise');
});

/** One seat is open for next season. */
function openSeat() { const game = career(), driver = game.storyDrivers()[0]; game.contractState(driver).racesRemaining = game.racesLeftThisSeason(); game.ownerDriverWish = () => null; return { game, name: game.driverName(driver) }; }
const dropDriver = (game, name) => { game.fantasyRoster = game.fantasyRoster.filter(asset => game.driverName(asset) !== name); };
test('a driver: the bonus follows from who drives next season', () => {
  const { game, name } = openSeat(); assert.equal(finish(game, 'sponsor-driver', ['accept']), 'agreed'); assert.equal(agreed(game).area, name);
  game.sponsorContracts = []; game.closeStaleStories(); assert.ok(agreed(game), 'the agreement outlives the contract');
  const budget = game.careerBudget; game.settleSponsorDrivers(); assert.equal(game.careerBudget, budget + 4_000_000); assert.equal(game.storylines.promises[0].status, 'kept');
  const lost = openSeat(); finish(lost.game, 'sponsor-driver', ['accept']); dropDriver(lost.game, lost.name); lost.game.marketDriverRefusal = () => ''; lost.game.settleSponsorDrivers(); assert.equal(lost.game.storylines.promises[0].status, 'broken'); assert.equal(lost.game.sponsorReputation, 45);
  const chose = openSeat(); finish(chose.game, 'sponsor-driver', ['accept']); chose.game.storylines.past.push({ kind: 'no-renewal', person: chose.name, year: chose.game.seasonYear, cause: 'x', answers: [], ending: 'good' }); dropDriver(chose.game, chose.name); chose.game.settleSponsorDrivers(); assert.equal(chose.game.storylines.promises.length, 0); assert.equal(chose.game.sponsorReputation, 50);
});

test('the season start settles the driver bonus, and a story ends when the partner leaves', () => {
  const source = require('node:fs').readFileSync('src/app/features/season-rollover.feature.ts', 'utf8'); assert.match(source, /this\.settleSponsorDrivers\(\);/);
  const game = career(); game.startStory('', 'sponsor-scandal'); game.sponsorContracts = []; wait(game, 1); assert.equal(ended(game), 'cut-short');
});

test('the page shows what is agreed, and a brand remembers it in a later contract', () => {
  const game = career({ consecutiveMisses: 3 }); finish(game, 'sponsor-results', ['promise']);
  assert.match(game.sponsorAgreementLines()[0].state, /^\d races? left$/);
  game.storylines.promises[0].status = 'broken'; game.sponsorContracts[0].name = `${NAME} 2`; assert.equal(game.sponsorStoryFacts({ kind: 'sponsor-scandal', person: `${NAME} 2`, amount: 0, id: 'x' }).brokenYear, game.seasonYear);
});
