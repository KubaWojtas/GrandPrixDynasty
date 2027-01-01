const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer } = require('./helpers/real-game.cjs');
const talks = require('./helpers/load-ts.cjs').loadTs('src/app/domain/agent-talks.ts');

const nameOf = asset => asset.displayName || asset.name;
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message ?? ''} ${actual}`);

/** One more race in the books, with this result for the driver. */
const race = (game, name, position, out = '') => {
  const round = game.completedRaces.length + 1;
  const result = { name, team: 'Any', position, points: 0, status: out ? 'DNF' : 'Finished', gap: '', fantasy: false };
  game.completedRaces = [...game.completedRaces, { round, name: `Race ${round}`, country: '', results: [result], fantasyResults: [], winner: '', fantasyPoints: 0, raceEvents: out ? [`${name} retires on lap 9 ${out}.`] : [] }];
};
const rivalDriver = game => game.careerDriverMarket.find(item => !['Free Agent', 'Retired', 'Williams'].includes(item.currentTeam) && !game.marketDriverRefusal(item, game.suggestedDriverSuccessionSeat()) && !game.agentTalkBlock(item.name));

/** Offers a rival's driver a share of what he asks, lets him race, and returns the talk after his answer. */
const offer = (factor, during = () => {}) => {
  const game = newCareer('Williams', 8, 2027);
  game.careerBudget = 500_000_000;
  game.prepareMarketCompetition = () => {};
  const driver = rivalDriver(game);
  game.startMarketNegotiation(driver);
  const ask = game.marketAgentAsk(driver);
  game.marketNegotiationOfferAnnual = Math.round(ask * factor);
  game.sendMarketOffer();
  const talk = game.pendingTalkFor(driver.name);
  during(game, driver.name);
  game.agentAnswers(talk);
  return { game, driver, talk, ask, mail: () => game.careerMail.find(item => item.id === talk.mailId) };
};

test('wins and podiums raise the price, accidents lower it, and the sum has a limit', () => {
  near(talks.formShift([{ race: 'A', kind: 'win' }]), 0.1);
  near(talks.formShift([{ race: 'A', kind: 'podium' }]), 0.06);
  near(talks.formShift([{ race: 'A', kind: 'podium' }, { race: 'B', kind: 'crash' }]), 0);
  near(talks.formShift([{ race: 'A', kind: 'win' }, { race: 'B', kind: 'win' }]), 0.15);
  near(talks.formShift(Array(4).fill({ race: 'A', kind: 'collision' })), -0.15);
  assert.equal(talks.formLine([]), '');
  assert.equal(talks.formLine([{ race: 'Monaco Grand Prix', kind: 'podium' }]), 'His podium at the Monaco Grand Prix has raised his price.');
  assert.equal(talks.formLine([{ race: 'A', kind: 'win' }, { race: 'B', kind: 'crash' }]), 'His win at the A and his crash at the B have raised his price.');
});

test('only his own results between the offer and the answer count, and a broken car does not', () => {
  const kinds = [];
  for (const [position, out] of [[1, ''], [3, ''], [4, ''], [20, 'after a driver incident'], [20, 'with broken suspension after contact'], [20, 'with an engine failure'], [20, 'to save the engine']]) {
    const game = newCareer('Williams', 8, 2027);
    race(game, 'Test Driver', 1);
    const talk = { target: 'Test Driver', racesAtSend: 1 };
    assert.deepEqual(game.resultsWhileWaiting(talk), [], 'a win before the offer is old news');
    race(game, 'Test Driver', position, out);
    kinds.push(game.resultsWhileWaiting(talk)[0]?.kind);
    assert.deepEqual(game.resultsWhileWaiting({ target: 'Somebody Else', racesAtSend: 1 }), []);
  }
  assert.deepEqual(kinds, ['win', 'podium', undefined, 'crash', 'collision', undefined, undefined]);
});

test('an offer that was good enough is not after a win, unless it was generous', () => {
  assert.equal(offer(1).talk.status, 'ready');
  const won = offer(1, (game, name) => race(game, name, 1));
  assert.equal(won.talk.status, 'counter');
  assert.match(won.mail().body, /His win at the Race 1 has raised his price\./);
  assert.equal(offer(1.2, (game, name) => race(game, name, 1)).talk.status, 'ready');
});

test('an offer that was too low is enough after a crash', () => {
  assert.equal(offer(0.95).talk.status, 'counter');
  const crashed = offer(0.95, (game, name) => race(game, name, 20, 'after a driver incident'));
  assert.equal(crashed.talk.status, 'ready');
  assert.match(crashed.mail().body, /His crash at the Race 1 has lowered his price\./);
});

test('in the week you asked for, the agreed salary moves with his results', () => {
  for (const [position, out, up] of [[1, '', true], [20, 'after a driver incident', false]]) {
    const { game, driver, talk, mail } = offer(1);
    race(game, driver.name, 1); // he has answered: his terms are fixed
    const agreed = talk.snapshot.marketNegotiationOfferAnnual;
    game.askAgentToWait(talk.mailId);
    race(game, driver.name, position, out);
    game.agentAfterWaitWeek(talk);
    assert.equal(talk.status, 'counter');
    const now = talk.snapshot.marketNegotiationCounterAnnual;
    near(Math.round(now / agreed * 50) / 50, up ? 1.1 : 0.94);
    assert.match(mail().body, up ? /raised his price/ : /lowered his price/);
    game.acceptAgentReply(talk.mailId);
    assert.equal(game.preContractAgreements.find(item => item.driverName === driver.name)?.annualSalary, now, game.toast);
  }
  const quiet = offer(1);
  quiet.game.askAgentToWait(quiet.talk.mailId);
  quiet.game.agentAfterWaitWeek(quiet.talk);
  assert.equal(quiet.talk.status, 'ready');
});

test('your own driver asks more after a win too, also in the week you asked for', () => {
  const play = (during, week = () => {}) => {
    const game = newCareer('Williams', 15, 2027);
    game.careerBudget = 500_000_000;
    const name = nameOf(game.fantasyDriverAssets[0]);
    game.beginDriverContractNegotiation(game.fantasyDriverAssets[0]);
    assert.ok(game.contractTalk, game.toast);
    game.contractTalk.offerSalary = game.contractAskFor(game.contractTalk.offerYears);
    game.sendContractOffer();
    const talk = game.pendingTalkFor(name);
    during(game, name);
    game.agentAnswers(talk);
    if (talk.status === 'ready') { game.askAgentToWait(talk.mailId); week(game, name); game.agentAfterWaitWeek(talk); }
    return { game, talk, name };
  };
  assert.equal(play(() => {}).talk.status, 'ready');
  assert.equal(play((game, name) => race(game, name, 1)).talk.status, 'counter');
  const { game, talk, name } = play(() => {}, (g, n) => race(g, n, 2));
  assert.equal(talk.status, 'counter');
  const salary = talk.snapshot.contractTalk.counter.salary;
  assert.ok(salary > talk.snapshot.contractTalk.offerSalary);
  game.acceptAgentReply(talk.mailId);
  assert.equal(game.driverContracts[name].annualSalary, salary, game.toast);
});

test('the races already run when the offer left survive a reload, and a new season starts from zero', () => {
  const game = newCareer('Williams', 8, 2027);
  const driver = rivalDriver(game);
  race(game, driver.name, 1);
  game.startMarketNegotiation(driver);
  game.sendMarketOffer();
  assert.equal(talks.restoreAgentTalks(JSON.parse(JSON.stringify(game.agentTalks))).pending[0].racesAtSend, 1);
  const next = newCareer('Williams', 8, 2027);
  race(next, 'Test Driver', 2);
  assert.equal(next.resultsWhileWaiting({ target: 'Test Driver', racesAtSend: 24 }).length, 1);
  assert.deepEqual(next.resultsWhileWaiting({ target: 'Test Driver' }), [], 'an offer from an older save');
});
