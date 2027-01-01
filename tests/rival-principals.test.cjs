const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('./helpers/load-ts.cjs').loadTs('src/app/domain/rival-principals.ts');
const { newCareer, newLeagueCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');

const career = (team = 'Haas') => newCareer(team, 7);
const ring = (game, call) => { game.planRivalCall(call); game.rivalPrincipals.call.due = game.careerCalendarDateIso; game.checkRivalCall(); };
const tease = { kind: 'tease', cause: 'slow-stop', about: 'Austria', team: 'Ferrari' };
const deal = (kind, team = 'Ferrari') => ({ kind: 'deal', deal: kind, team, about: kind === 'reserve' ? 'Jonas Lindqvist' : '' });
const staffOf = (game, team = 'Ferrari') => ({ id: 'target-1', name: 'Jane Doe', role: 'raceEngineer', rating: 80, annualSalary: 1e6, team, experienceYears: 9, contractYears: 1, reputation: 60, availableYear: 2026 });
const race = (game, own, results, raceEvents = []) => {
  const done = { round: game.completedRaces.length + 1, name: 'Austrian Grand Prix', results, raceEvents, fantasyPoints: 0, fantasyResults: own.map((position, i) => ({ name: game.driverName(game.fantasyDriverAssets[i]), team: 'Haas', position, points: 0, status: 'FINISHED' })) };
  game.completedRaces = [...game.completedRaces, done];
  return done;
};
const field = (team, ...places) => places.map((position, i) => ({ name: `${team} ${i}`, team, position, points: 0, status: 'FINISHED' }));

test('the words for a score', () => assert.deepEqual([0, 24, 25, 44, 45, 50, 64, 65, 100].map(score => rules.attitude(score).label), ['Hostile', 'Hostile', 'Cool', 'Cool', 'Polite', 'Polite', 'Polite', 'Friendly', 'Friendly']));

test('a quarter of every opinion fades in the winter', () => {
  let state = rules.remember(rules.noRivalPrincipals(), 'A', { text: 'x', iso: '2026-05-01', change: -40 });
  state = rules.winterFade(state);
  assert.equal(rules.scoreOf(state, 'A'), 20);
  assert.equal(rules.scoreOf(state, 'B'), 50);
});

test('with no opinions and no deals the list of teams after you does not change', () => {
  const teams = ['A', 'B', 'C'], state = rules.noRivalPrincipals();
  assert.deepEqual(rules.teamsAfterYou(state, teams, 2026, 'staff', team => team), teams);
  assert.equal(rules.keepShift(50), 0);
  const moved = { ...state, opinions: { A: { score: 90, memories: [] }, B: { score: 5, memories: [] } } };
  assert.deepEqual(rules.teamsAfterYou(moved, teams, 2026, 'staff', team => team), ['B', 'B', 'C']);
  const agreed = { ...state, deals: [{ kind: 'drivers', team: 'C', principal: 'C', year: 2026 }] };
  assert.deepEqual(rules.teamsAfterYou(agreed, teams, 2026, 'driver', team => team), ['A', 'B']);
  assert.deepEqual(rules.teamsAfterYou(agreed, teams, 2026, 'staff', team => team), teams);
  assert.deepEqual(rules.teamsAfterYou(agreed, teams, 2027, 'driver', team => team), teams);
});

test('every call has words and three answers', () => {
  const base = { team: 'T', principal: 'P', about: 'Austria', due: '', year: 2026, race: 1, rang: true, later: false, mailId: '' };
  for (const extra of [...['slow-stop', 'retired', 'win', 'podium', 'beat-them', 'behind-them'].map(cause => ({ kind: 'tease', cause })), ...['staff', 'driver', 'junior'].map(cause => ({ kind: 'complaint', cause })), ...['reserve', 'staff', 'drivers'].map(kind => ({ kind: 'deal', deal: kind }))])
    for (const version of [0, 1]) {
      const call = { ...base, ...extra, version }, words = rules.callWords(call), answers = rules.callAnswers(call);
      assert.ok(words.quote && words.text);
      assert.equal(answers.length, 3);
      for (const answer of answers) assert.equal(!!rules.answerMemory(call, answer), !!answer.change);
    }
});

test('Continue stops on the day the phone rings and opens the page', () => {
  const game = career();
  game.careerMail.forEach(mail => { mail.read = true; if (mail.action) mail.action.resolved = true; });
  game.planRivalCall(tease);
  for (let i = 0; i < 6 && !game.openRivalCall(); i++) game.continueCareer();
  assert.ok(game.openRivalCall());
  assert.equal(game.careerCalendarDateIso, game.rivalPrincipals.call.due);
  assert.ok(game.principalsPageOpen());
  assert.match(game.buildPageHero().title, /^“.+”$/);
  assert.equal(game.buildDockNextStep().key, 'rival-call');
  assert.ok(game.buildHomeDecisions().some(item => item.key === 'rival-call'));
});

test('calling back later sends one mail and lets time go on', () => {
  const game = career(); ring(game, tease);
  const mails = game.careerMail.length;
  game.callBackLater(); game.openPrincipalsPage(); game.callBackLater();
  assert.equal(game.careerMail.length, mails + 1);
  assert.equal(game.openRivalCall().mailId, game.careerMail[0].id);
  assert.ok(game.inboxMail.includes(game.careerMail[0]), 'in the inbox, not with the news');
  assert.notEqual(game.buildDockNextStep()?.key, 'rival-call');
  game.answerRivalCall('laugh');
  assert.equal(game.principalScore('Ferrari'), 53);
  assert.ok(game.careerMail[0].read);
});

test('teasing back costs goodwill and lifts your drivers', () => {
  const game = career(), name = game.driverName(game.fantasyDriverAssets[0]); ring(game, tease);
  game.driverMorale[name] = 60;
  game.answerRivalCall('tease');
  assert.equal(game.principalScore('Ferrari'), 45);
  assert.equal(game.driverMorale[name], 62);
  assert.equal(game.openRivalCall(), null);
  assert.ok(game.rivalCallReply.text);
  game.navigateDock('hq', 'career');
  assert.equal(game.rivalCallReply, null);
});

test('a call you never answer ends after two races', () => {
  const game = career(); ring(game, tease);
  game.rivalCallAfterRace(race(game, [9, 12], field('Ferrari', 1, 2)));
  assert.ok(game.openRivalCall());
  game.rivalCallAfterRace(race(game, [9, 12], field('Ferrari', 1, 2)));
  assert.equal(game.openRivalCall(), null);
  assert.equal(game.principalScore('Ferrari'), 48);
});

test('a tease is about something that happened', () => {
  const game = career(), name = game.driverName(game.fantasyDriverAssets[0]), pick = () => 0;
  const say = (own, results, events) => game.rivalTeaseWish(race(game, own, results, events), pick);
  assert.deepEqual(say([9, 12], [...field('Ferrari', 1, 2), ...field('Williams', 14, 15)], [`SLOW STOP: ${name} loses 6.0 s in the pits on lap 20 because of a wheel nut.`]), { kind: 'tease', cause: 'slow-stop', team: 'Ferrari', about: 'Austria' });
  assert.equal(say([1, 12], field('Ferrari', 2, 3)).cause, 'win');
  assert.equal(say([3, 12], [...field('Ferrari', 1, 2), ...field('Williams', 14, 15)]).team, 'Williams');
  assert.equal(say([9, 12], field('Ferrari', 1, 2)).cause, 'behind-them');
});

test('a borrowed reserve can race for you, is not yours, and goes back when you break the deal', () => {
  const game = career(); game.academyRoster = []; ring(game, deal('reserve'));
  game.answerRivalCall('accept');
  const driver = game.reserveDrivers[0];
  assert.equal(driver.name, 'Jonas Lindqvist');
  assert.ok(game.reserveHasSuperLicence(driver));
  assert.ok(!game.canPromoteAcademy(driver, 0) && !game.canPlanAcademyPromotion(driver, 0) && !game.canTrainAcademy(driver) && !game.juniorFree(driver));
  const again = reopen((saveForReal(game), game));
  assert.ok(again.isBorrowedDriver(again.reserveDrivers[0]));
  game.careerBudget = 1e9;
  game.startGardeningLeave(staffOf(game), 1e6, 1e5, 2);
  assert.equal(game.reserveDrivers.length, 0);
  assert.equal(game.principalScore('Ferrari'), 50 - 20 - 12);
  assert.equal(game.rivalPrincipals.call.kind, 'complaint');
});

test('a promise kept until the end of the season is worth ten, and the reserve goes back', () => {
  const game = career(); game.academyRoster = []; ring(game, deal('reserve'));
  game.answerRivalCall('accept');
  game.seasonComplete || Object.defineProperty(game, 'seasonComplete', { value: true, configurable: true });
  game.closeRivalSeason();
  assert.equal(game.reserveDrivers.length, 0);
  assert.equal(game.rivalPrincipals.deals.length, 0);
  assert.equal(game.rivalPrincipals.opinions[game.principalName('Ferrari')].memories[0].text, 'You kept your deal');
  assert.equal(game.principalScore('Ferrari'), 58);
});

test('no deal keeps rivals away from your staff, a staff deal does', () => {
  const game = career(), teams = ['Ferrari', 'Williams'];
  assert.deepEqual(game.teamsAfterYou(teams, 'staff'), teams);
  ring(game, deal('staff')); game.answerRivalCall('accept');
  assert.deepEqual(game.teamsAfterYou(teams, 'staff'), ['Williams']);
  assert.ok(game.dealAgainst('Ferrari', 'staff') && !game.dealAgainst('Ferrari', 'driver'));
});

test('the press answers about a team are remembered', () => {
  const game = career();
  game.pressAboutRival('Ferrari', 'call-out-rival'); game.pressAboutRival('Williams', 'deflect-rival'); game.pressAboutRival(undefined, 'call-out-rival');
  assert.deepEqual([game.principalScore('Ferrari'), game.principalScore('Williams')], [44, 53]);
  assert.equal(game.principalRows().at(-1).team, 'Ferrari');
  assert.equal(game.principalRows(), game.principalRows());
});

test('opinions, deals and the open call survive a save, and broken ones are dropped', () => {
  const game = career(); game.pressAboutRival('Ferrari', 'call-out-rival'); ring(game, tease);
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual(JSON.parse(JSON.stringify(again.rivalPrincipals)), JSON.parse(JSON.stringify(game.rivalPrincipals)));
  assert.deepEqual(rules.restoreRivalPrincipals({ opinions: { A: null }, deals: [{}], call: { kind: 'tease', cause: 'toString' } }), rules.noRivalPrincipals());
  assert.deepEqual(rules.restoreRivalPrincipals(undefined), rules.noRivalPrincipals());
});

test('below F1 the phone stays quiet', () => {
  const game = newLeagueCareer('Prema Racing', 3);
  assert.deepEqual(game.rivalPrincipalTeams(), []);
  game.pressAboutRival('Ferrari', 'call-out-rival');
  assert.deepEqual(game.rivalPrincipals.opinions, {});
});

test('with only friends around, nobody comes for your people', () => {
  const state = { ...rules.noRivalPrincipals(), opinions: { A: { score: 90, memories: [] } } };
  assert.deepEqual(rules.teamsAfterYou(state, ['A'], 2026, 'driver', team => team), []);
});

test('a drivers deal also keeps that team out of the transfer mails', () => {
  const game = career(), cards = game.rivalPaddockCards.filter(team => team.name !== 'Haas');
  assert.deepEqual(game.cardsAfterYou(cards), cards, 'nothing changes without deals or opinions');
  ring(game, deal('drivers')); game.answerRivalCall('accept');
  assert.ok(!game.cardsAfterYou(cards).some(card => card.name === 'Ferrari'));
});

test('a borrowed reserve costs you no programme and gets no training camp', () => {
  const game = career(); game.academyRoster = []; ring(game, deal('reserve')); game.answerRivalCall('accept');
  const before = game.careerBudget, rating = game.reserveDrivers[0].rating;
  assert.equal(game.academyProgrammeCostPerRace, 0);
  for (let round = 1; round < 6; round++) game.progressAcademyAfterRace(round);
  assert.equal(game.careerBudget, before);
  assert.equal(game.reserveDrivers[0].rating, rating);
  game.generateManagementInboxEvents();
  assert.ok(!game.careerMail.some(mail => mail.action?.kind === 'academy-development'));
});

test('the two races to answer count from the day the phone rings', () => {
  const game = career(); game.planRivalCall(tease);
  race(game, [9, 12], field('Ferrari', 1, 2));
  game.rivalPrincipals.call.due = game.careerCalendarDateIso; game.checkRivalCall();
  game.rivalCallAfterRace(race(game, [9, 12], field('Ferrari', 1, 2)));
  assert.ok(game.openRivalCall());
});

test('a dismissal does not let the opinions fade twice', () => {
  const game = career(); game.principalRemembers('Ferrari', 'x', -40);
  game.seasonComplete || Object.defineProperty(game, 'seasonComplete', { value: true, configurable: true });
  game.reviewBoardContract = () => { game.careerDismissed = true; };
  game.startNewYear();
  assert.equal(game.principalScore('Ferrari'), 10);
});

test('your history comes along to another team, deals and calls do not', () => {
  const game = career(); game.pressAboutRival('Ferrari', 'call-out-rival'); ring(game, deal('staff', 'Williams')); game.answerRivalCall('accept'); ring(game, tease);
  game.startCareer(game.constructors.find(team => team.name === 'Alpine'), { year: 2027, races: [] });
  assert.equal(game.principalScore('Ferrari'), 44);
  assert.deepEqual([game.rivalPrincipals.deals.length, game.rivalPrincipals.call], [0, null]);
});
