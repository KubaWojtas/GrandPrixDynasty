const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const { ACADEMY_STORIES, brokenJuniorPromise } = loadTs('src/app/domain/academy-stories.ts');
const engine = loadTs('src/app/domain/storylines.ts');
const facts = { name: 'Alex Example', age: 19, rating: 70, driver: 'Kim Racer', seasons: 2, motivation: 60, mood: 60, reserve: false, canSeat: true, canReserve: true, canPractice: true, canPromiseReserve: true, seatYear: 2029, other: 'Robin Rival', winner: 'Alex Example', loser: 'Robin Rival', rival: 'Ferrari', fee: 2_000_000, brokenYear: 0, keptYear: 0 };
const every = [...Array(100).keys()];
const paths = (story, cause, f) => [...story.options(cause, f).map(item => item.key), 'silence'].flatMap(key => { const reply = story.reply?.(cause, [key], f); return reply ? [...reply.options.map(item => [key, item.key]), [key, 'silence']] : [[key]]; });

test('there are three academy stories, and every ending can happen', () => {
  assert.deepEqual(Object.keys(ACADEMY_STORIES).sort(), ['academy-agent', 'academy-rivals', 'academy-seat']);
  for (const [kind, story] of Object.entries(ACADEMY_STORIES)) {
    const seen = new Set();
    for (const cause of Object.keys(story.causes)) for (const answers of paths(story, cause, facts)) for (const roll of every) seen.add(story.ending(cause, answers, facts, roll));
    assert.deepEqual([...seen].sort(), Object.keys(story.endings).sort(), kind);
  }
});

test('every academy mail has three complete versions with a subject', () => {
  const check = (parts, where) => { for (const [index, part] of parts.entries()) {
    assert.equal(new Set(part.versions.map(item => item.body)).size, 3, `${where} ${part.key}`);
    for (const version of part.versions) { if (!index) assert.ok(version.subject, part.key); assert.doesNotMatch(`${version.subject ?? ''} ${version.body}`, /undefined|NaN|null|\b(she|her)\b|—|€0\.0+m/i, part.key); }
  } };
  for (const [kind, story] of Object.entries(ACADEMY_STORIES)) for (const cause of Object.keys(story.causes)) for (const extra of [{}, { brokenYear: 2027 }, { keptYear: 2027 }]) {
    const f = { ...facts, ...extra };
    check(story.opening(cause, f), kind);
    for (const ending of Object.keys(story.endings)) check(story.letter(cause, ending, f), kind);
    for (const { key } of story.options(cause, f)) { const reply = story.reply?.(cause, [key], f); if (reply) check(reply.letter, kind); }
  }
  for (const type of ['junior-seat', 'junior-reserve', 'junior-practice']) check(brokenJuniorPromise(type), type);
});

test('only what is possible is offered, and promises survive saving', () => {
  const keys = (kind, extra) => ACADEMY_STORIES[kind].options(Object.keys(ACADEMY_STORIES[kind].causes)[0], { ...facts, ...extra }).map(item => item.key);
  assert.deepEqual(keys('academy-seat', { canSeat: false, canReserve: false, canPractice: false }), ['patience']);
  assert.ok(!keys('academy-agent', { canSeat: false, canPromiseReserve: false }).some(key => key.startsWith('step')));
  assert.ok(!ACADEMY_STORIES['academy-seat'].reply('ready', ['patience'], { ...facts, canSeat: false }).options.some(item => item.key === 'plan'));
  const promises = ['junior-seat', 'junior-reserve', 'junior-practice'].map(type => ({ person: 'Alex Example', type, text: 'x', year: 2027, dueRace: 9, amount: 0, status: 'open' }));
  assert.deepEqual(JSON.parse(JSON.stringify(engine.restoreStorylines({ ...engine.emptyStorylines(), promises }).promises)), promises);
});

// ---- In the game --------------------------------------------------------------------------------------------

const base = newCareer('Williams', 11, 2027), STARTS = ['startStory', 'startCarStory', 'startOwnerStory', 'startStaffStory', 'startSponsorStory', 'startAcademyStory'];
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 200;
base.careerBudget = 100_000_000; base.scoutAcademyProspects(); for (const prospect of base.academyProspects.slice(0, 2)) base.recruitAcademyProspect(prospect);
for (const key of STARTS) base[key] = () => false;
for (let round = 0; round < 6; round++) startNextRace(base, true);
for (const key of [...STARTS, 'save']) delete base[key];
Object.assign(base.storylines, { running: [], past: [], promises: [], effects: [], lastStart: null });
saveForReal(base);

/** Six races done, and two juniors with nothing to complain about. */
function career(first = {}, second = {}) {
  const game = reopen(base);
  game.save = () => {};
  Object.assign(game, { careerBudget: 60_000_000, boardConfidence: 80, rivalAcademyOffers: [] });
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  const quiet = { age: 19, rating: 45, potential: 85, academySeasons: 0, recruitedYear: game.seasonYear, motivation: 60, confidence: 60, role: 'academy' };
  game.academyRoster.forEach((junior, index) => { Object.assign(junior, quiet, index ? { rating: 30 } : {}, index ? second : first); Object.assign(junior.agent, { mood: 80, contractYearsRemaining: 3, lastNegotiationYear: 0 }); });
  return game;
}
const one = game => game.academyRoster[0];
const mailOf = game => game.careerMail.find(mail => mail.id === game.storylines.running[0]?.mailId);
const options = game => mailOf(game).action.options.map(item => item.key);
const wait = (game, days = 5) => { for (let i = 0; i < days; i++) { const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); } };
const answer = (game, key) => { game.answerStory(mailOf(game).id, key); wait(game); };
const ended = game => game.storylines.past.at(-1)?.ending;
function finish(game, kind, answers, roll = 0) { assert.ok(game.startStory('', kind), `${kind} starts`); game.storyRoll = () => roll; for (const key of answers) answer(game, key); return ended(game); }
/** Counts races without driving them. */
const races = (game, count) => { for (let i = 0; i < count; i++) { game.hash = () => 1; game.updateStoriesAfterRace(); delete game.hash; } };
/** Two equal juniors, and one of the two reserve places is taken. */
function rivals() { const game = career({ rating: 65 }, { rating: 64 }); game.academyRoster.push({ ...structuredClone(one(game)), id: 'taken', name: 'Taken Place', role: 'reserve', rating: 30 }); return game; }
const promised = game => game.storylines.promises[0];

test('a junior writes only when he has a reason', () => {
  for (const kind of Object.keys(ACADEMY_STORIES)) assert.ok(!career().startStory('', kind), kind);
  assert.ok(career({ rating: 82 }).startStory('', 'academy-seat')); assert.ok(career({ rating: 62, academySeasons: 2 }).startStory('', 'academy-seat'));
  assert.ok(!career({ rating: 82, age: 17 }).startStory('', 'academy-seat'), 'too young');
  assert.ok(!career({ rating: 82, loan: { team: 'x', series: 'F2' } }).startStory('', 'academy-seat'), 'on loan');
  const wanted = career({ rating: 82 }); wanted.rivalAcademyOffers = [{ juniorId: one(wanted).id, status: 'pending' }]; assert.ok(!wanted.startStory('', 'academy-seat'));
});

test('seat: reserve driver at once, with the money that the answer says', () => {
  const game = career({ rating: 82 }), name = one(game).name, budget = game.careerBudget; game.startStory('', 'academy-seat'); assert.ok(options(game).includes('reserve')); answer(game, 'reserve');
  assert.equal(ended(game), 'reserve'); assert.equal(game.juniorByName(name).role, 'reserve'); assert.equal(game.careerBudget, budget - 250_000);
  const poor = career({ rating: 82 }); poor.startStory('', 'academy-seat'); poor.careerBudget = 1000; poor.answerStory(mailOf(poor).id, 'reserve'); assert.ok(!mailOf(poor).action.resolved);
});

test('seat: honest words can keep him or lose him', () => {
  const stays = career({ rating: 82 }); assert.equal(finish(stays, 'academy-seat', ['patience', 'no'], 99), 'waits'); assert.equal(stays.academyRoster.length, 2);
  const leaves = career({ rating: 82 }), name = one(leaves).name; assert.equal(finish(leaves, 'academy-seat', ['patience', 'no'], 0), 'gone'); assert.equal(leaves.juniorByName(name), undefined);
});

test('seat: the promise is kept by a race seat, and broken two seasons later', () => {
  const kept = career({ rating: 82 }), name = one(kept).name; finish(kept, 'academy-seat', ['plan']); assert.equal(promised(kept).type, 'junior-seat'); races(kept, 12); assert.equal(promised(kept).status, 'open', 'races do not matter');
  kept.academyRoster = kept.academyRoster.slice(1); kept.storyDrivers()[0].name = kept.storyDrivers()[0].displayName = name; races(kept, 1); assert.equal(promised(kept).status, 'kept');
  const broken = career({ rating: 82 }), gone = one(broken).name; finish(broken, 'academy-seat', ['plan']); broken.seasonYear += 2; races(broken, 1); assert.equal(promised(broken).status, 'broken'); assert.equal(broken.juniorByName(gone), undefined);
});

test('practice and reserve promises are kept in time or cost his trust', () => {
  const game = career({ rating: 82, role: 'reserve' }); finish(game, 'academy-seat', ['practice']); const before = one(game).motivation;
  game.checkJuniorPromises(one(game).name); assert.equal(promised(game).status, 'kept'); assert.ok(one(game).motivation > before);
  const late = career({ rating: 82, role: 'reserve' }); finish(late, 'academy-seat', ['practice']); races(late, 7); assert.equal(promised(late).status, 'open'); races(late, 1); assert.equal(promised(late).status, 'broken'); assert.equal(late.academyRoster.length, 2);
  assert.match(require('node:fs').readFileSync('src/app/features/academy-and-reserves.feature.ts', 'utf8'), /this\.checkJuniorPromises\(reserve\.name\)/);
});

test('agent: every answer does what it says', () => {
  const start = () => { const game = career({ rating: 60 }); one(game).agent.contractYearsRemaining = 1; return game; };
  const pay = start(), budget = pay.careerBudget, support = one(pay).agent.annualSupport; assert.equal(finish(pay, 'academy-agent', ['pay']), 'paid'); assert.equal(pay.careerBudget, budget - 300_000); assert.equal(one(pay).agent.annualSupport, support + 100_000); assert.equal(one(pay).agent.contractYearsRemaining, 3);
  const step = start(); assert.equal(finish(step, 'academy-agent', ['step-reserve']), 'promised'); assert.equal(promised(step).type, 'junior-reserve'); step.promoteAcademyToReserve(one(step)); races(step, 1); assert.equal(promised(step).status, 'kept');
  const sell = start(), money = sell.careerBudget; sell.startStory('', 'academy-agent'); assert.match(mailOf(sell).sender, /^Agent of /); answer(sell, 'refuse'); const { fee } = sell.academyStoryFacts(sell.storylines.running[0]); answer(sell, 'sell'); assert.equal(ended(sell), 'sold'); assert.equal(sell.careerBudget, money + fee); assert.equal(sell.academyRoster.length, 1);
  assert.equal(finish(start(), 'academy-agent', ['junior'], 0), 'calmed'); assert.equal(finish(start(), 'academy-agent', ['junior'], 99), 'angry'); assert.equal(finish(start(), 'academy-agent', ['refuse', 'keep'], 99), 'stays'); assert.equal(finish(start(), 'academy-agent', ['refuse', 'keep'], 0), 'gone');
});

test('rivals: the winner gets the reserve place, and the loser feels it', () => {
  const start = () => { const game = rivals(); game.startStory('', 'academy-rivals'); return game; };
  const game = start(), [, second] = game.academyRoster, budget = game.careerBudget; assert.equal(game.storylines.running[0].cause, 'reserve'); assert.equal(mailOf(game).sender, 'Academy director'); answer(game, 'second');
  assert.equal(ended(game), 'chosen'); assert.equal(second.role, 'reserve'); assert.equal(one(game).role, 'academy'); assert.equal(one(game).motivation, 48); assert.equal(game.careerBudget, budget - 250_000);
  const trial = start(), money = trial.careerBudget; answer(trial, 'test'); assert.equal(trial.academyRoster.filter(item => item.role === 'reserve').length, 2); assert.equal(trial.careerBudget, money - 450_000);
  const winner = trial.academyRoster.find(item => item.role === 'reserve' && item.id !== 'taken').name; assert.ok(trial.careerMail.find(mail => mail.id === trial.agentReplyMailId).body.includes(winner));
  const drift = start(); answer(drift, 'alone'); assert.ok(['peace', 'feud'].includes(ended(drift)));
  const away = start(); away.academyRoster = away.academyRoster.slice(0, 1); wait(away, 1); assert.equal(ended(away), 'cut-short');
});

test('what a mail said does not change before the next one', () => {
  const trial = rivals(); trial.startStory('', 'academy-rivals'); trial.answerStory(mailOf(trial).id, 'test');
  const [first, second] = trial.academyRoster, winner = first.role === 'reserve' ? first : second, loser = winner === first ? second : first; loser.rating = 99; winner.rating = 40; wait(trial);
  assert.ok(winner.motivation > loser.motivation, 'the winner of the test day stays the winner');
  const sale = career({ rating: 60 }); one(sale).agent.contractYearsRemaining = 1; sale.startStory('', 'academy-agent'); const before = sale.academyStoryFacts(sale.storylines.running[0]).fee; one(sale).rating = 84; assert.equal(sale.academyStoryFacts(sale.storylines.running[0]).fee, before); assert.ok(before > 500_000);
});

test('the reserve place is offered right after a race too, when nobody can be moved yet', () => {
  const game = career({ rating: 82 }); Object.defineProperty(game, 'canScoutOrManageAcademy', { value: false }); game.startStory('', 'academy-seat'); assert.ok(options(game).includes('reserve'));
  game.answerStory(mailOf(game).id, 'reserve'); assert.ok(!mailOf(game).action.resolved); assert.match(game.toast, /between race weekends/);
});

test('his agent gets no money when the story stops before the deal is done', () => {
  const game = career({ rating: 60 }); one(game).agent.contractYearsRemaining = 1; game.startStory('', 'academy-agent'); const budget = game.careerBudget; game.answerStory(mailOf(game).id, 'pay'); game.academyRoster = []; game.closeStaleStories();
  assert.equal(ended(game), 'cut-short'); assert.equal(game.careerBudget, budget);
});

test('a broken promise closes an open offer from another team as well', () => {
  const game = career({ rating: 82 }), id = one(game).id; finish(game, 'academy-seat', ['plan']); game.rivalAcademyOffers = [{ juniorId: id, status: 'pending' }]; game.seasonYear += 2; races(game, 1); assert.equal(game.rivalAcademyOffers.length, 0);
});

test('the academy page shows the promise, and the driver page remembers his time as a junior', () => {
  const game = career({ rating: 82 }), name = one(game).name; finish(game, 'academy-seat', ['plan']);
  assert.match(game.juniorPromiseLines(name)[0], /^A race seat by the start of \d{4}$/);
  assert.match(require('node:fs').readFileSync('src/app/pages/academy-page.component.html', 'utf8'), /g\.juniorPromiseLines\(junior\.name\)/);
  assert.equal(game.finishedStoriesFor(name)[0].title, 'You promised him a race seat'); assert.doesNotMatch(game.finishedStoriesFor(name)[0].reason, /renew|undefined/);
});

test('the mail says what silence does', () => {
  const game = career({ rating: 82 }); game.startStory('', 'academy-seat'); assert.match(game.careerMailIgnoreOutcome(mailOf(game)), /leave/);
});

test('a promise counts from the moment you make it, also when you keep it before he replies', () => {
  const game = career({ rating: 82, role: 'reserve' }); game.startStory('', 'academy-seat'); game.answerStory(mailOf(game).id, 'practice'); assert.equal(promised(game).status, 'open');
  game.checkJuniorPromises(one(game).name); wait(game); assert.equal(ended(game), 'practice'); assert.equal(game.storylines.promises.length, 1); assert.equal(promised(game).status, 'kept');
  assert.match(game.careerMail.find(mail => mail.id === game.agentReplyMailId).body, /word|promise/); races(game, 9); assert.equal(promised(game).status, 'kept');
  const last = career({ rating: 82 }); last.startStory('', 'academy-seat'); last.answerStory(mailOf(last).id, 'plan'); Object.defineProperty(last, 'seasonComplete', { value: true }); last.closeStaleStories(); assert.equal(ended(last), 'cut-short'); assert.equal(promised(last).type, 'junior-seat', 'the end of the season does not wipe it out');
});

test('a dispute about a junior and a story about him do not run together', () => {
  const game = career({ rating: 82 }); game.transferRules.choices.push({ id: 'x', kind: 'crb', driver: one(game).id, team: 'Mercedes', options: [] }); assert.ok(!game.startStory('', 'academy-seat'));
  const busy = career({ rating: 82 }, { potential: 40 }); busy.transferRoll = () => 0; busy.transferRules.choices = []; busy.transferRules.handled = []; busy.startStory('', 'academy-seat'); busy.maybeJuniorDispute(); assert.equal(busy.transferRules.choices.length, 0);
  const calm = career({ rating: 82 }); calm.transferRoll = () => 0; calm.transferRules.choices = []; calm.transferRules.handled = []; calm.maybeJuniorDispute(); assert.equal(calm.transferRules.choices.length, 1);
});

test('the story about the last reserve place needs exactly one free place that nobody was promised', () => {
  const cause = game => game.academyStoryStarts('academy-rivals')[0]?.cause; assert.equal(cause(rivals()), 'reserve'); assert.equal(cause(career({ rating: 65 }, { rating: 64 })), 'attention', 'two free places');
  const game = rivals(); game.academyRoster.push({ ...structuredClone(one(game)), id: 'waits', name: 'Waiting Junior', rating: 30 }); game.addStoryPromise('Waiting Junior', 'junior-reserve', 'A place as reserve driver', 0); assert.equal(cause(game), 'attention');
  assert.ok(!game.juniorCanBeReserve(one(game)), 'the place is promised to somebody else');
});

test('his agent does not write about an expired contract, or after new terms this season', () => {
  const game = career({ rating: 60 }), { agent } = one(game); agent.contractYearsRemaining = 0; agent.mood = 10; assert.ok(!game.startStory('', 'academy-agent'));
  agent.contractYearsRemaining = 1; agent.lastNegotiationYear = game.seasonYear; assert.ok(!game.startStory('', 'academy-agent')); agent.lastNegotiationYear--; assert.ok(game.startStory('', 'academy-agent'));
});

test('a junior is in one story at a time', () => {
  const game = career({ rating: 82 }, { rating: 80 }); game.startStory('', 'academy-seat'); game.storylines.races += 3; one(game).rating = 79; assert.ok(!game.startStory('', 'academy-rivals'));
});

test('promises to juniors move with you to another team', () => {
  const game = career({ rating: 82 }); finish(game, 'academy-seat', ['plan']); game.addStoryPromise('Kim Racer', 'upgrade', 'A better engine', 0); game.endAllStories(); assert.deepEqual(game.storylines.promises.map(item => item.type), ['junior-seat']);
});

test('he does not leave when his promotion is planned, and a reserve driver is not appointed twice', () => {
  const game = career({ rating: 82 }); game.startStory('', 'academy-seat'); answer(game, 'patience'); game.storyRoll = () => 0; game.answerStory(mailOf(game).id, 'no'); one(game).promotionPlan = { seat: 0, year: game.seasonYear + 1 }; wait(game); assert.equal(ended(game), 'cut-short'); assert.equal(game.academyRoster.length, 2);
  const twice = career({ rating: 82 }); twice.startStory('', 'academy-seat'); one(twice).role = 'reserve'; twice.answerStory(mailOf(twice).id, 'reserve'); assert.match(twice.toast, /already/);
  const full = career({ rating: 82 }); full.startStory('', 'academy-seat'); for (const id of ['a', 'b']) full.academyRoster.push({ ...structuredClone(one(full)), id, name: id, role: 'reserve' }); full.answerStory(mailOf(full).id, 'reserve'); assert.match(full.toast, /taken/);
});

test('what an agent agreed and how a junior feels survive saving', () => {
  const game = career({ rating: 60 }); game.juniorMood(one(game), -100, -100); assert.ok(one(game).motivation > 0 && one(game).agent.mood > 0); one(game).agent.contractYearsRemaining = 5; const { motivation, agent } = one(game), mood = agent.mood;
  delete game.save; saveForReal(game); const again = one(reopen(game)); assert.equal(again.motivation, motivation); assert.equal(again.agent.mood, mood); assert.equal(again.agent.contractYearsRemaining, 5);
});

test('the driver page counts no races for a seat promise, and no mail names an offer that you did not see', () => {
  const game = career({ rating: 82 }); finish(game, 'academy-seat', ['plan']); assert.doesNotMatch(game.storyPromiseState(promised(game)), /race/);
  for (const { subject, body } of ACADEMY_STORIES['academy-agent'].letter('contract', 'stays', facts)[0].versions) assert.doesNotMatch(subject + body, /Ferrari/);
});
