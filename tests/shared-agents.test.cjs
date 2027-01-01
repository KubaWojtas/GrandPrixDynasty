const test = require('node:test');
const assert = require('node:assert/strict');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const { loadTs } = require('./helpers/load-ts.cjs');
const agents = loadTs('src/app/domain/driver-agents.ts');
const talks = loadTs('src/app/domain/agent-talks.ts');

const nameOf = asset => asset.displayName || asset.name;
const rivalDrivers = game => game.careerDriverMarket.filter(item => !['Free Agent', 'Retired', 'Williams'].includes(item.currentTeam) && !game.marketDriverRefusal(item, game.suggestedDriverSuccessionSeat()) && !game.agentTalkBlock(item.name));
const career = () => { const game = newCareer('Williams', 8, 2027); game.careerBudget = 500_000_000; game.prepareMarketCompetition = () => {}; return game; };
const setOpinion = (game, name, value) => { game.agentTalks.opinions = { [game.agentName(name)]: value }; };
const send = (game, driver, factor = 1) => {
  game.startMarketNegotiation(driver);
  assert.equal(game.marketNegotiationDriverId, driver.id, game.toast);
  game.marketNegotiationOfferAnnual = Math.round(game.marketAgentAsk(driver) * factor);
  game.sendMarketOffer();
  return game.pendingTalkFor(driver.name);
};
const answered = (game, driver, factor) => { const talk = send(game, driver, factor); game.agentAnswers(talk); return talk; };

test('twelve agents, and a driver keeps his style', () => {
  const names = Object.values(agents.AGENTS).flat();
  assert.equal(new Set(names).size, 12);
  const game = career();
  for (const driver of game.careerDriverMarket) assert.ok(agents.AGENTS[game.driverAgentProfile(driver.name).style].includes(game.agentName(driver.name)));
  const drivers = new Set(game.careerDriverMarket.map(driver => driver.name));
  assert.ok(names.every(name => !drivers.has(name)));
});

test('the opinion sets the price, the pace and the patience', () => {
  assert.deepEqual([0, 50, 100].map(value => Math.round(agents.opinionPrice(value) * 100)), [105, 100, 95]);
  assert.deepEqual([35, 36, 64, 65].map(agents.opinionStep), [-1, 0, 0, 1]);
  assert.deepEqual([100, 50, 10].map(agents.opinionAfterWinter), [88, 50, 20]);
  assert.equal(agents.changedOpinion(5, 'promise-broken'), 0);
  const game = career(), driver = rivalDrivers(game).sort((a, b) => b.annualSalary - a.annualSalary)[0];
  const look = value => {
    setOpinion(game, driver.name, value);
    game.startMarketNegotiation(driver);
    const ask = game.marketAgentAsk(driver), patience = game.marketNegotiationTalk.patience;
    game.marketNegotiationOfferAnnual = Math.round(ask * 0.9);
    game.sendMarketOffer();
    const talk = game.pendingTalkFor(driver.name), days = talks.daysBetween(talk.sentIso, talk.replyIso);
    game.dropTalk(talk);
    return { ask, patience, days };
  };
  const bad = look(0), neutral = look(50), good = look(100);
  assert.ok(good.ask < neutral.ask && neutral.ask < bad.ask, JSON.stringify([bad, neutral, good]));
  assert.ok(good.patience > bad.patience);
  assert.equal(bad.days, neutral.days + 1);
  assert.equal(good.days, neutral.days - 1);
});

test('everything you do in talks reaches the agent, and with that the other clients', () => {
  const act = (work, factor) => {
    const game = career(), all = rivalDrivers(game);
    const driver = all.find(item => all.some(other => other !== item && game.agentName(other.name) === game.agentName(item.name)));
    assert.ok(driver, 'an agent with two clients');
    const other = all.find(item => item !== driver && game.agentName(item.name) === game.agentName(driver.name));
    const before = game.agentOpinion(other.name);
    work(game, driver, factor);
    return game.agentOpinion(other.name) - before;
  };
  const change = agents.OPINION_CHANGE;
  assert.equal(act((game, driver) => game.acceptAgentReply(answered(game, driver).mailId)), change.signed);
  assert.equal(act((game, driver) => game.declineAgentReply(answered(game, driver).mailId)), change.declined);
  assert.equal(act((game, driver) => game.askAgentToWait(answered(game, driver).mailId)), change['asked-to-wait']);
  assert.equal(act((game, driver) => game.agentOfferLapses(answered(game, driver))), change.lapsed);
  assert.equal(act((game, driver) => game.withdrawAgentTalk(send(game, driver).id)), change.withdrawn);
  assert.equal(act((game, driver) => game.pushAgentTalk(send(game, driver, 0.9).id)), change.pushed);
  assert.equal(act((game, driver) => game.endMarketTalksByAgent(driver)), change['talks-ended']);
  assert.equal(act((game, driver) => game.recordAgentOutcome(driver.name, 'A promise was broken.', 'promise-broken')), change['promise-broken']);
  assert.equal(act((game, driver) => {
    game.addCareerMail('management', 'Press', 'Story', 'Story');
    game.careerMail[0].action = { kind: 'agent-media-response', targetId: driver.name, label: 'Answer' };
    game.respondToAgentMedia(game.careerMail[0].id, 'criticise');
  }), change.criticised);
});

test('your own driver has an agent with an opinion too, and staff have none', () => {
  const game = career(), asset = game.fantasyDriverAssets[1], name = nameOf(asset);
  game.beginDriverContractNegotiation(asset);
  const neutral = game.contractAskFor(game.contractTalk.offerYears);
  setOpinion(game, name, 0);
  assert.ok(game.contractAskFor(game.contractTalk.offerYears) > neutral);
  game.contractTalkEnded(game.negotiationFlow);
  assert.equal(game.agentOpinion(name), 0);
  const before = { ...game.agentTalks.opinions };
  const staff = { id: 's', kind: 'staff', target: 'Somebody', status: 'waiting', snapshot: {}, replyIso: '2027-01-02' };
  game.agentTalks.pending = [staff];
  assert.equal(game.agentRemembers(staff), '');
  game.withdrawAgentTalk('s');
  assert.deepEqual(game.agentTalks.opinions, before);
});

test('a free agent still answers within two days, whatever the agent thinks', () => {
  const game = career();
  game.marketNegotiationSeat = 0;
  const driver = game.careerDriverMarket.find(item => item.currentTeam === 'Free Agent' && !game.marketDriverRefusal(item, 0) && !game.marketLicenceBlock(item));
  for (const opinion of [0, 100]) {
    setOpinion(game, driver.name, opinion);
    const talk = send(game, driver, 0.9), days = talks.daysBetween(talk.sentIso, talk.replyIso);
    assert.ok(days >= 1 && days <= 2, String(days));
    game.dropTalk(talk);
  }
});

test('the line names the agent, the other clients and the opinion', () => {
  assert.equal(agents.clientsLine([]), 'Represents nobody else here.');
  assert.equal(agents.clientsLine(['A']), 'Also represents A.');
  assert.equal(agents.clientsLine(['A', 'B', 'C', 'D', 'E']), 'Also represents A, B, C and 2 more.');
  const game = career(), name = rivalDrivers(game)[0].name;
  setOpinion(game, name, 70);
  assert.match(game.agentLine(name), new RegExp(`^Agent: ${game.agentName(name)}\\. .+ Likes working with you\\.$`));
  assert.doesNotMatch(game.agentLine(name), new RegExp(`represents [^.]*${name}`));
});

test('opinions are saved, and fade each winter', () => {
  const game = career(), name = rivalDrivers(game)[0].name;
  setOpinion(game, name, 90);
  saveForReal(game);
  assert.equal(reopen(game).agentOpinion(name), 90);
  game.agentsNewSeason();
  assert.equal(game.agentOpinion(name), 80);
  assert.deepEqual(talks.restoreAgentTalks({ opinions: { A: 'x', B: 400 } }).opinions, { B: 100 });
});
