const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');

const { RARE_STORIES, otherEngines, engineWord } = loadTs('src/app/domain/rare-stories.ts');
const engine = loadTs('src/app/domain/storylines.ts');
const facts = { building: 'wind tunnel', rebuild: 1_400_000, fast: 2_800_000, insurance: 1_120_000, days: 56, fastDays: 28, ownerPays: false, supplier: 'Mercedes', strong: 'Ferrari', cheap: 'Audi', strongWord: 'a weaker engine', cheapWord: 'a weaker engine', keeps: false, nextYear: 2028, buyer: 'Goldcrest Sports Group', confidence: 60, name: 'Alex Example', seatDriver: 'Kim Racer', salary: 12_000_000, lowSalary: 9_600_000, lowers: true };
const every = [...Array(100).keys()];
const paths = (story, cause, f) => [...story.options(cause, f).map(item => item.key), 'silence'].flatMap(key => { const reply = story.reply?.(cause, [key], f); return reply ? [...reply.options.map(item => [key, item.key]), [key, 'silence']] : [[key]]; });

test('there are four rare events, and every ending can happen', () => {
  assert.deepEqual(Object.keys(RARE_STORIES).sort(), ['rare-engine', 'rare-fire', 'rare-star', 'rare-takeover']);
  for (const [kind, story] of Object.entries(RARE_STORIES)) {
    const seen = new Set();
    for (const cause of Object.keys(story.causes)) for (const yes of [true, false]) { const f = { ...facts, ownerPays: yes, keeps: yes, lowers: yes }; for (const answers of paths(story, cause, f)) for (const roll of every) seen.add(story.ending(cause, answers, f, roll)); }
    assert.deepEqual([...seen].sort(), Object.keys(story.endings).sort(), kind);
  }
});

test('every rare mail has three complete versions with a subject', () => {
  const check = parts => { for (const [index, part] of parts.entries()) {
    assert.equal(new Set(part.versions.map(item => item.body)).size, 3, part.key);
    for (const version of part.versions) { if (!index) assert.ok(version.subject, part.key); assert.doesNotMatch(`${version.subject ?? ''} ${version.body}`, /undefined|NaN|null|\b(she|her)\b|—|€0\.0+m/i, part.key); }
  } };
  for (const story of Object.values(RARE_STORIES)) for (const cause of Object.keys(story.causes)) for (const yes of [true, false]) {
    const f = { ...facts, ownerPays: yes, keeps: yes, lowers: yes };
    check(story.opening(cause, f));
    for (const ending of Object.keys(story.endings)) check(story.letter(cause, ending, f));
    for (const { key } of story.options(cause, f)) { const reply = story.reply?.(cause, [key], f); if (reply) check(reply.letter); }
  }
});

test('the other engines go from strong to weak, and a new engine survives saving', () => {
  assert.deepEqual(otherEngines('Mercedes'), ['Ferrari', 'Honda', 'Red Bull Ford', 'Audi']);
  assert.match(engineWord('Audi', 'Mercedes'), /stronger/); assert.match(engineWord('Mercedes', 'Audi'), /weaker/); assert.match(engineWord('Ferrari', 'Honda'), /as strong/);
  const engines = { Williams: { supplier: 'Audi', before: 'Mercedes', from: 2028 } };
  assert.deepEqual(JSON.parse(JSON.stringify(engine.restoreStorylines({ ...engine.emptyStorylines(), engines }).engines)), engines);
  assert.deepEqual(JSON.parse(JSON.stringify(engine.restoreStorylines({ ...engine.emptyStorylines(), engines: { Williams: { supplier: 3 } } }).engines)), {});
  assert.deepEqual(JSON.parse(JSON.stringify(engine.restoreStorylines({}).engines)), {}, 'an old save');
});

// ---- In the game --------------------------------------------------------------------------------------------

const base = newCareer('Williams', 11, 2027), STARTS = ['startStory', 'startCarStory', 'startOwnerStory', 'startStaffStory', 'startSponsorStory', 'startAcademyStory', 'startRareStory'];
for (const asset of base.fantasyDriverAssets) base.contractState(asset).racesRemaining = 200;
base.careerBudget = 100_000_000;
for (const key of STARTS) base[key] = () => false;
for (let round = 0; round < 6; round++) startNextRace(base, true);
for (const key of [...STARTS, 'save']) delete base[key];
Object.assign(base.storylines, { running: [], past: [], promises: [], effects: [], agreements: [], lastStart: null });
saveForReal(base);

/** Six races done, no buildings, and no reason for any event but the engine. */
function career() {
  const game = reopen(base);
  game.save = () => {};
  Object.assign(game, { careerBudget: 60_000_000, boardConfidence: 80, facilities: { ...game.facilities, simulator: 0, windTunnel: 0, pitCrew: 0 }, facilityConstruction: {}, facilityProposals: {}, investorOfferStatus: 'none', ownershipSaleStatus: 'none', careerSeasonHistory: [] });
  for (const mail of game.careerMail) if (mail.action) mail.action.resolved = true;
  return game;
}
const mailOf = game => game.careerMail.find(mail => mail.id === game.storylines.running[0]?.mailId);
const options = game => mailOf(game).action.options.map(item => item.key);
const nextDay = game => { const date = new Date(`${game.careerCalendarDateIso}T12:00:00Z`); date.setUTCDate(date.getUTCDate() + 1); game.simulateCalendarDaysTo(date.toISOString().slice(0, 10)); };
const answer = (game, key) => { game.answerStory(mailOf(game).id, key); for (let i = 0; i < 5; i++) nextDay(game); };
const ended = game => game.storylines.past.at(-1)?.ending;
/** Fixes the sides of an event that are decided by chance. */
function set(game, fixed) { const real = game.rareStoryFacts; game.rareStoryFacts = story => ({ ...real.call(game, story), ...fixed }); }
const fire = () => { const game = career(); game.facilities.windTunnel = 2; assert.ok(game.startStory('', 'rare-fire')); return game; };
const champion = game => { game.careerSeasonHistory = [{ year: game.seasonYear - 1, finalPosition: 1 }]; game.managerEmployerStartYear = game.seasonYear - 2; return game; };
function starCareer() {
  const game = champion(career()), left = game.racesLeftThisSeason(), [seat] = game.storyDrivers();
  game.contractState(seat).racesRemaining = left;
  const star = game.careerDriverMarket.filter(driver => !['Free Agent', 'Retired', game.selectedCareerConstructorName].includes(driver.currentTeam)).sort((a, b) => b.rating - a.rating)[0];
  star.racesRemaining = left; star.rating = 97;
  assert.ok(game.startStory('', 'rare-star')); assert.equal(game.storylines.running[0].person, star.name);
  return { game, star, seat };
}

test('an event needs its reason', () => {
  const game = career(); for (const kind of ['rare-fire', 'rare-takeover', 'rare-star']) assert.ok(!game.startStory('', kind), kind);
  assert.ok(career().startStory('', 'rare-engine'));
  const works = career(); works.selectedCareerConstructorName = 'Ferrari'; assert.ok(!works.startStory('', 'rare-engine'), 'builds its own engine');
  assert.ok(champion(career()).startStory('', 'rare-takeover')); const poor = career(); poor.careerBudget = 1_000_000; assert.ok(poor.startStory('', 'rare-takeover'));
  const open = champion(career()); open.ownershipSaleStatus = 'pending'; assert.ok(!open.startStory('', 'rare-takeover'));
});

test('events are rare: the dice of the year, one a season, and a long rest', () => {
  const game = career(); let years = 0;
  for (let id = 0; id < 600; id++) { game.careerSaveId = `career-${id}`; if (game.rareStoryDue('rare-fire')) years++; }
  assert.ok(years > 60 && years < 140, `${years} of 600`);
  game.hash = () => 0; assert.ok(game.rareStoryDue('rare-fire'));
  game.storylines.past = [{ kind: 'rare-engine', person: 'x', cause: 'x', year: game.seasonYear, answers: [], ending: 'late' }]; assert.ok(!game.rareStoryDue('rare-fire'));
  game.storylines.past = [{ kind: 'rare-fire', person: 'x', cause: 'x', year: game.seasonYear - 5, answers: [], ending: 'late' }]; assert.ok(!game.rareStoryDue('rare-fire'));
  game.storylines.past[0].year--; assert.ok(game.rareStoryDue('rare-fire'));
});

test('fire: the level is gone at once, and every way out does what it says', () => {
  const game = fire(), budget = game.careerBudget; assert.equal(game.facilities.windTunnel, 1); const { rebuild, days } = game.rareStoryFacts(game.storylines.running[0]);
  assert.equal(rebuild, 2_100_000, 'half of the lost level'); answer(game, 'rebuild'); assert.equal(ended(game), 'rebuilt'); assert.equal(game.careerBudget, budget - rebuild); assert.equal(game.facilityConstruction.windTunnel.targetLevel, 2);
  for (let i = 0; i < days; i++) game.processStoryReplies(); assert.ok(game.facilityConstruction.windTunnel.daysRemaining > days / 2);
  const fast = fire(); answer(fast, 'fast'); assert.ok(fast.facilityConstruction.windTunnel.daysRemaining <= days / 2);
  const money = fire(), before = money.careerBudget; answer(money, 'insurance'); assert.equal(ended(money), 'insured'); assert.equal(money.careerBudget, before + 1_680_000); assert.ok(!money.facilityConstruction.windTunnel);
  const poor = fire(); poor.careerBudget = 1000; poor.answerStory(mailOf(poor).id, 'rebuild'); assert.ok(!mailOf(poor).action.resolved);
});

test('fire: the owner pays or refuses, and then you choose again', () => {
  const pays = fire(); set(pays, { ownerPays: true }); const budget = pays.careerBudget; answer(pays, 'owner'); assert.equal(ended(pays), 'owner'); assert.equal(pays.careerBudget, budget); assert.ok(pays.facilityConstruction.windTunnel);
  const no = fire(); set(no, { ownerPays: false }); answer(no, 'owner'); assert.deepEqual(options(no), ['rebuild', 'fast', 'insurance']); answer(no, 'rebuild'); assert.equal(ended(no), 'rebuilt');
});

test('an event that the season cuts short still gets its ending', () => {
  const burned = fire(), budget = burned.careerBudget; Object.defineProperty(burned, 'seasonComplete', { value: true }); burned.closeStaleStories(); assert.equal(ended(burned), 'insured'); assert.equal(burned.careerBudget, budget + 1_680_000);
  const game = career(); game.startStory('', 'rare-engine'); Object.defineProperty(game, 'seasonComplete', { value: true }); game.closeStaleStories(); assert.equal(ended(game), 'late'); assert.equal(game.engineSupplierOf('Williams', game.seasonYear + 1), 'Audi');
});

test('engine: the new one is in the car next season, not before', () => {
  const game = career(), next = game.seasonYear + 1, budget = game.careerBudget; game.startStory('', 'rare-engine'); assert.equal(mailOf(game).sender, 'Mercedes'); assert.equal(mailOf(game).category, 'technical'); answer(game, 'cheap');
  assert.equal(ended(game), 'cheap'); assert.equal(game.careerBudget, budget - 1_000_000); assert.equal(game.engineSupplierOf('Williams'), 'Mercedes'); assert.equal(game.engineSupplierOf('Williams', next), 'Audi');
  assert.match(game.playerCarFitSummary, /^Mercedes power unit.*From \d+ you race with Audi\.$/); assert.ok(!game.rareStoryStart('rare-engine'), 'not twice');
  const same = career(), rivals = game.carDesignOf('Haas').engine; same.careerSaveId = game.careerSaveId; same.workPlan = structuredClone(game.workPlan); game.buildCarsForNewSeason(next); same.buildCarsForNewSeason(next);
  assert.ok(Math.abs(same.carDesigns.Williams.engine - game.carDesigns.Williams.engine - 6) < 0.01, 'eight points of power'); assert.ok(rivals); assert.equal(game.carDesigns.Haas.engine, same.carDesigns.Haas.engine);
  game.seasonYear = next; assert.match(game.playerCarFitSummary, /^Audi power unit/); assert.doesNotMatch(game.playerCarFitSummary, /From/);
  game.buildCarsForNewSeason(next + 1); same.buildCarsForNewSeason(next + 1); assert.ok(same.carDesigns.Williams.engine - game.carDesigns.Williams.engine < 6, 'only once');
});

test('engine: they stay for money or refuse, and silence costs you the choice', () => {
  const stays = career(), budget = stays.careerBudget; stays.startStory('', 'rare-engine'); set(stays, { keeps: true }); answer(stays, 'stay'); assert.equal(ended(stays), 'stays'); assert.equal(stays.careerBudget, budget - 4_000_000); assert.deepEqual(Object.keys(stays.storylines.engines), []);
  const no = career(); no.startStory('', 'rare-engine'); set(no, { keeps: false }); answer(no, 'stay'); assert.deepEqual(options(no), ['strong', 'cheap']); answer(no, 'strong'); assert.equal(no.engineSupplierOf('Williams', no.seasonYear + 1), 'Ferrari');
  const late = career(), money = late.careerBudget; late.startStory('', 'rare-engine'); late.storyIgnored(mailOf(late)); for (let i = 0; i < 5; i++) nextDay(late); assert.equal(ended(late), 'late'); assert.equal(late.careerBudget, money - 2_000_000);
});

test('takeover: a new owner, with or without the money you asked for', () => {
  const play = (key, roll) => { const game = champion(career()); game.startStory('', 'rare-takeover'); game.storyRoll = () => roll; const before = { owner: game.investorName, budget: game.careerBudget, confidence: game.boardConfidence }; answer(game, key); return { game, before }; };
  const sold = play('support', 0); assert.equal(ended(sold.game), 'sold'); assert.equal(sold.game.investorName, 'Goldcrest Sports Group'); assert.equal(sold.game.ownershipSaleStatus, 'completed');
  const rich = play('money', 0); assert.equal(ended(rich.game), 'rich'); assert.equal(rich.game.careerBudget - sold.game.careerBudget, 8_000_000);
  const against = play('oppose', 99); assert.equal(ended(against.game), 'against'); assert.equal(against.game.investorName, 'Goldcrest Sports Group'); assert.ok(against.game.boardConfidence < sold.game.boardConfidence);
  const blocked = play('oppose', 0); assert.equal(ended(blocked.game), 'blocked'); assert.equal(blocked.game.investorName, blocked.before.owner); assert.equal(blocked.game.boardConfidence, blocked.before.confidence + 5);
  const gone = play('money', 99); assert.equal(ended(gone.game), 'withdrawn'); assert.equal(gone.game.careerBudget, gone.before.budget); assert.notEqual(gone.game.ownershipSaleStatus, 'pending');
});

test('star: he signs for next season in the seat that is open', () => {
  const { game, star, seat } = starCareer(), budget = game.careerBudget, seatName = seat.displayName || seat.name; assert.equal(mailOf(game).category, 'drivers');
  const { salary } = game.rareStoryFacts(game.storylines.running[0]); game.answerStory(mailOf(game).id, 'sign');
  const deal = game.preContractAgreements.at(-1); assert.equal(deal.driverName, star.name); assert.equal(deal.annualSalary, salary); assert.equal(deal.effectiveYear, game.seasonYear + 1); assert.equal(game.careerBudget, budget - deal.signingBonus); assert.ok(game.hasPreContractForSeat(deal.seat));
  assert.equal(game.driverName(game.storyDrivers()[deal.seat]), seatName);
  for (let i = 0; i < 5; i++) nextDay(game); assert.equal(ended(game), 'signed'); assert.equal(game.finishedStoriesFor(star.name)[0].title, 'He signed for next season');
  game.seasonYear++; game.applyPreContractAgreements(); assert.ok(game.fantasyDriverAssets.some(asset => (asset.displayName || asset.name) === star.name), 'he drives for you'); assert.equal(game.driverContracts[star.name].annualSalary, salary);
});

test('star: a lower salary, a refusal and no answer', () => {
  const low = starCareer().game; set(low, { lowers: true }); answer(low, 'lower'); assert.deepEqual(options(low), ['sign', 'decline']); const { lowSalary } = low.rareStoryFacts(low.storylines.running[0]); answer(low, 'sign'); assert.equal(ended(low), 'cheap'); assert.equal(low.preContractAgreements.at(-1).annualSalary, lowSalary);
  const no = starCareer().game; answer(no, 'decline'); assert.equal(ended(no), 'declined'); assert.equal(no.preContractAgreements.length, 0);
  const silent = starCareer().game; silent.storyIgnored(mailOf(silent)); for (let i = 0; i < 5; i++) nextDay(silent); assert.equal(ended(silent), 'ignored');
  const taken = starCareer(); taken.game.agentTalks.rivalDeals.push({ driver: taken.star.name, team: 'Ferrari', year: taken.game.seasonYear + 1 }); taken.game.closeStaleStories(); assert.equal(ended(taken.game), 'cut-short');
});

test('an open event survives saving and reloading, with its own line about no answer', () => {
  const lines = new Set(), again = () => { delete base.save; saveForReal(base); };
  for (const make of [fire, () => { const game = career(); game.startStory('', 'rare-engine'); return game; }, () => { const game = champion(career()); game.startStory('', 'rare-takeover'); return game; }, () => starCareer().game]) {
    const game = make(), before = JSON.parse(JSON.stringify(game.rareStoryFacts(game.storylines.running[0]))); lines.add(game.careerMailIgnoreOutcome(mailOf(game)));
    delete game.save; saveForReal(game); const back = reopen(game); again();
    assert.deepEqual(JSON.parse(JSON.stringify(back.rareStoryFacts(back.storylines.running[0]))), before); assert.ok(mailOf(back));
  }
  assert.equal(lines.size, 4); assert.ok(!lines.has(''));
});

test('nothing else decides about the building, the team or the seat while you do', () => {
  const burned = fire(); assert.match(burned.facilityTalkProblem('windTunnel'), /fire/); assert.notEqual(burned.ownerBuilding('windTunnel'), 'windTunnel');
  const sale = champion(career()); sale.startStory('', 'rare-takeover'); sale.storylines.races += 3; for (const kind of ['owner-sale', 'owner-plan']) assert.ok(!sale.startStory('', kind), kind);
  const { game, seat } = starCareer(); game.answerStory(mailOf(game).id, 'sign'); game.closeStaleStories(); assert.equal(game.storylines.running.length, 1, 'his mail still comes'); assert.ok(!game.storySeatOpen(game.driverName(seat)));
  const elsewhere = career(); elsewhere.startStory('', 'rare-engine'); answer(elsewhere, 'cheap'); elsewhere.endAllStories(); assert.equal(elsewhere.storylines.engines.Williams.supplier, 'Audi', 'the old team keeps its engine');
});

test('what you choose is paid with your answer, and comes back when they refuse', () => {
  const burned = fire(), budget = burned.careerBudget; burned.answerStory(mailOf(burned).id, 'fast'); assert.equal(burned.careerBudget, budget - 4_200_000); burned.careerBudget = 1000; for (let i = 0; i < 5; i++) nextDay(burned); assert.equal(burned.careerBudget, 1000); assert.ok(burned.facilityConstruction.windTunnel);
  const game = career(), money = game.careerBudget; game.startStory('', 'rare-engine'); set(game, { keeps: false }); game.answerStory(mailOf(game).id, 'stay'); assert.equal(game.careerBudget, money - 4_000_000); for (let i = 0; i < 5; i++) nextDay(game); assert.equal(game.careerBudget, money); assert.deepEqual(options(game), ['strong', 'cheap']);
  const poor = career(); poor.startStory('', 'rare-engine'); poor.careerBudget = 900_000; poor.answerStory(mailOf(poor).id, 'cheap'); assert.ok(!mailOf(poor).action.resolved); assert.doesNotMatch(poor.toast, /another answer/, 'there is none');
});

test('a season that ends does not turn a refusal into a yes', () => {
  const end = game => { Object.defineProperty(game, 'seasonComplete', { value: true }); game.closeStaleStories(); return ended(game); };
  const burned = fire(); set(burned, { ownerPays: false }); burned.answerStory(mailOf(burned).id, 'owner'); assert.equal(end(burned), 'insured');
  const game = career(), money = game.careerBudget; game.startStory('', 'rare-engine'); set(game, { keeps: false }); game.answerStory(mailOf(game).id, 'stay'); assert.equal(end(game), 'late'); assert.equal(game.careerBudget, money - 2_000_000);
});

test('no second sale: not from the owner, not in the same season, not after a refusal, and not when you are leaving', () => {
  const again = champion(career()); again.investorName = 'Goldcrest Sports Group'; assert.ok(again.startStory('', 'rare-takeover')); assert.notEqual(again.storylines.running[0].person, 'Goldcrest Sports Group');
  const sold = champion(career()); Object.assign(sold, { ownershipSaleStatus: 'completed', ownershipSaleYear: sold.seasonYear }); assert.ok(!sold.startStory('', 'rare-takeover')); sold.ownershipSaleYear--; assert.ok(sold.startStory('', 'rare-takeover'));
  const invested = champion(career()); Object.assign(invested, { investorOfferStatus: 'accepted', investorOfferYear: invested.seasonYear }); assert.ok(!invested.startStory('', 'rare-takeover'));
  const blocked = champion(career()); blocked.startStory('', 'rare-takeover'); blocked.storyRoll = () => 0; answer(blocked, 'oppose'); assert.equal(ended(blocked), 'blocked'); assert.ok(blocked.ownerStays());
  for (const kind of ['rare-engine', 'rare-takeover']) { const leaving = champion(career()); leaving.pendingManagerTakeover = { team: 'Haas' }; assert.ok(!leaving.startStory('', kind), kind); }
});

test('the star is a stranger who can work with your other driver, and nobody else asks for a driver now', () => {
  const { game, star } = starCareer(), free = () => { game.storylines.running = []; game.storylines.past = []; game.storylines.lastStart = null; return game.rareStoryStart('rare-star')?.person; };
  assert.equal(free(), star.name);
  game.formerDrivers = () => [star.name]; assert.notEqual(free(), star.name); delete game.formerDrivers;
  game.driverBond = name => name === star.name ? { level: 'hostile' } : null; assert.notEqual(free(), star.name); delete game.driverBond;
  for (const kind of ['owner-driver', 'sponsor-driver']) { free(); game.storylines.running = [{ kind, person: 'x', answers: [] }]; assert.equal(game.rareStoryStart('rare-star'), null, kind); }
  const other = starCareer().game; other.ownerDriverWish = () => ({ cause: 'name', about: 'x' }); assert.equal(other.ownerStoryReason('owner-driver'), null); assert.ok(!other.startStory('', 'sponsor-driver'));
  for (const { body } of RARE_STORIES['rare-star'].letter('title', 'signed', facts)[0].versions) assert.doesNotMatch(body, /told my team/, 'you decide when it becomes public');
});
