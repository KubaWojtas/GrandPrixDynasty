// Chemistry in a draft: people who really worked together make the team stronger.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const domain = file => loadTs(path.join(__dirname, '..', 'src', 'app', 'domain', file));
const { cardLink, chemistry, chemistryLinks, signed, teamRating } = domain('draft-chemistry.ts');
const { DRAFT_CATALOGUE: catalogue } = domain('draft-catalogue.ts');
const { simulateDraftSeason } = domain('draft-season.ts');
const { newDraft, nextRole, pickCard } = domain('draft-state.ts');

const find = (kind, name, season) => { const card = catalogue[kind].find(card => card.name.includes(name) && card.season === season); assert.ok(card, `${name} ${season}`); return card; };
const driver = (name, season) => find('drivers', name, season);
const told = picks => chemistryLinks(catalogue, picks).map(({ from, to, points, text }) => `${from} ${to} ${signed(points)}: ${text}`);

test('a whole team that worked together has six points', () => {
  const picks = { driver1: driver('Michael Schumacher', 2004), driver2: driver('Barrichello', 2004), reserve: driver('Alonso', 2005), engine: catalogue.engines.find(card => card.team === 'Ferrari' && card.season === 2004), principal: find('principals', 'Todt', 2004) };
  assert.deepEqual(told(picks), [
    'driver1 driver2 +2: Schumacher and Barrichello were team-mates at Ferrari',
    `driver1 engine +2: Schumacher raced with the ${picks.engine.name} in 2004`,
    'driver1 principal +2: Schumacher worked with Jean Todt in 2004',
  ]);
  assert.equal(chemistry(catalogue, picks), 6);
});

test('two stars who never shared a team clash, and two who did are team-mates', () => {
  const pair = (one, other) => told({ driver1: one, driver2: other });
  assert.deepEqual(pair(driver('Verstappen', 2023), driver('Michael Schumacher', 2004)), ['driver1 driver2 −2: Verstappen and Schumacher both want to be number one']);
  assert.match(pair(driver('Alonso', 2006), driver('Hamilton', 2008))[0], /\+2: Alonso and Hamilton were team-mates at McLaren/);
  const quiet = catalogue.drivers.find(card => card.rating < 94 && !catalogue.mates[['Max Verstappen', card.name].sort().join('|')] && card.name !== 'Max Verstappen');
  assert.deepEqual(pair(driver('Verstappen', 2023), quiet), [], 'only two stars clash');
});

test('another year with the same team counts for one, and the best link of the two drivers counts', () => {
  const engine = catalogue.engines.find(card => card.team === 'Ferrari' && card.season === 2012), massa = driver('Massa', 2008);
  const leclerc = driver('Leclerc', 2022);
  assert.match(told({ driver1: leclerc, engine })[0], /^driver1 engine \+1: Leclerc drove for Ferrari, but not in 2012$/);
  assert.match(told({ driver1: leclerc, driver2: massa, engine }).at(-1), /^driver2 engine \+2: Massa raced with/);
  assert.equal(told({ driver1: leclerc, driver2: massa, engine }).filter(line => line.includes(' engine ')).length, 1);
});

test('an engine links every driver whose team used it that year', () => {
  const shared = catalogue.engines.find(card => card.teams), user = catalogue.drivers.find(card => card.season === shared.season && shared.teams.includes(card.team));
  assert.equal(cardLink(catalogue, { driver1: user }, 'engine', shared).points, 2);
});

test('the first driver, the reserve and an unknown name make no link', () => {
  const schumacher = driver('Michael Schumacher', 2004), barrichello = driver('Barrichello', 2004);
  assert.equal(cardLink(catalogue, {}, 'driver1', schumacher), null);
  assert.equal(cardLink(catalogue, { driver1: schumacher }, 'reserve', barrichello), null);
  assert.deepEqual(chemistryLinks(catalogue, { driver1: schumacher, driver2: { ...barrichello, name: 'Nobody', rating: 80 } }), []);
});

test('every driver card is known with its own team in its own year', () => {
  for (const card of catalogue.drivers) assert.ok(catalogue.careers[card.name]?.[card.team]?.includes(card.season), `${card.name} ${card.team} ${card.season}`);
});

test('the team rating grows with the picks and has the chemistry in it', () => {
  const picks = { driver1: driver('Michael Schumacher', 2004) };
  assert.equal(teamRating(catalogue, {}), null);
  assert.equal(teamRating(catalogue, picks), picks.driver1.rating);
  const mate = driver('Barrichello', 2004);
  assert.equal(teamRating(catalogue, { ...picks, driver2: mate }), Math.round((picks.driver1.rating + mate.rating) / 2) + 2);
});

test('looking for links wins more than always taking the highest rating', () => {
  const worth = { driver1: 0.325, driver2: 0.325, reserve: 0.02, engine: 0.406, principal: 0.234 }, seeds = Array.from({ length: 600 }, (_, index) => `s${index}`);
  const average = value => seeds.reduce((sum, seed) => {
    let state = newDraft(catalogue, seed, null);
    for (let role = nextRole(state); role; role = nextRole(state)) state = pickCard(state, catalogue, [...state.options].sort((a, b) => value(state.picks, role, b) - value(state.picks, role, a))[0]);
    return sum + simulateDraftSeason({ name: 'Mine', picks: state.picks, chemistry: chemistry(catalogue, state.picks) }, seed).place;
  }, 0) / seeds.length;
  const highest = average((picks, role, card) => card.rating), links = average((picks, role, card) => card.rating * worth[role] + 1.23 * (cardLink(catalogue, picks, role, card)?.points ?? 0));
  assert.ok(links < highest - 0.05, `${links} against ${highest}`);
  assert.ok(highest > 1.8, `the real teams are worth racing: ${highest}`);
});
