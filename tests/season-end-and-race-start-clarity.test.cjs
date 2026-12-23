const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');

const pitWall = loadTs('src/app/domain/pit-wall.ts');
const { startingGridSnapshot } = loadTs('src/app/domain/starting-grid.ts');
const { mostRaceWins } = loadTs('src/app/domain/season-awards.ts');
const expiry = loadTs('src/app/domain/contract-expiry.ts');
const html = appTemplate();

const car = (name, over = {}) => ({ name, tyre: 'Hard', tyreAge: 12, tyreConditionPercent: 84, pitStops: 1, ...over });
const worn = { tyreAge: 30, tyreConditionPercent: 40 };
const choice = (kind, cars, laps = 24) => pitWall.recommendedPitChoice(kind, pitWall.neutralisedPitCalls(cars, laps));

test('the highlighted Safety Car button follows the engineer', () => {
  assert.equal(choice('safety-car', [car('Carlos Sainz'), car('Alex Albon')]), 'stay');
  assert.equal(choice('safety-car', [car('Carlos Sainz', worn), car('Alex Albon', worn)]), 'pit');
  assert.equal(choice('safety-car', [car('Carlos Sainz', worn), car('Alex Albon')]), 'pit-leader');
  assert.equal(choice('safety-car', [car('Carlos Sainz'), car('Alex Albon', worn)]), 'pit-trailer');
  assert.equal(choice('safety-car', []), null);
});

test('the VSC prompt highlights nothing when only one car should stop', () => {
  assert.equal(choice('vsc', [car('Carlos Sainz', worn), car('Alex Albon')]), null);
  assert.equal(choice('vsc', [car('Carlos Sainz'), car('Alex Albon')]), 'stay');
});

test('no Safety Car or VSC button is highlighted by default', () => {
  for (const kind of ['safety-car', 'vsc']) {
    const block = html.split(`*ngIf="decision.kind === '${kind}'"`)[1].split('decision-options')[0];
    assert.doesNotMatch(block, /decision-option recommended/);
    assert.match(block, new RegExp(`isRecommendedPitChoice\\('${kind}','stay'\\)`));
  }
});

test('before lights out the race shows the grid, not the result of lap 1', () => {
  const lapOne = { lap: 1, events: ['Russell overtakes Verstappen on lap 1'], entries: [
    { name: 'Russell', team: 'Mercedes', position: 1, startingGridPosition: 3, gap: 'LEADER', tyre: 'Soft', tyreAge: 1, pitStops: 0, status: 'Running', fantasy: false, elapsedSeconds: 80 },
    { name: 'Verstappen', team: 'Red Bull Racing', position: 2, startingGridPosition: 1, gap: 'P2', tyre: 'Medium', tyreAge: 1, pitStops: 0, status: 'Running', fantasy: false, elapsedSeconds: 81 },
    { name: 'Sainz', team: 'Williams', position: 3, startingGridPosition: 2, gap: 'DNF', tyre: 'Soft', tyreAge: 1, pitStops: 0, status: 'DNF', fantasy: true, elapsedSeconds: 82 },
  ] };
  const grid = startingGridSnapshot(lapOne);
  assert.deepEqual(grid.entries.map(entry => [entry.name, entry.position]), [['Verstappen', 1], ['Sainz', 2], ['Russell', 3]]);
  assert.ok(grid.entries.every(entry => entry.status === 'Running' && entry.elapsedSeconds === undefined));
  assert.deepEqual(grid.events, []);
  assert.equal(lapOne.entries[0].position, 1, 'the simulated lap is untouched');
  assert.equal(startingGridSnapshot(lapOne), grid, 'stable between template checks');
});

test('most race wins looks at the whole grid', () => {
  const race = (winner, team, own) => ({ winner, [own ? 'fantasyResults' : 'results']: [{ name: winner, team }] });
  assert.equal(mostRaceWins([]), null);
  assert.deepEqual(mostRaceWins([race('Max Verstappen', 'Red Bull Racing'), race('Carlos Sainz', 'Williams', true), race('Max Verstappen', 'Red Bull Racing')]), { names: ['Max Verstappen'], teams: ['Red Bull Racing'], wins: 2 });
  assert.deepEqual(mostRaceWins([race('Max Verstappen', 'Red Bull Racing'), race('Carlos Sainz', 'Williams', true)]).names, ['Carlos Sainz', 'Max Verstappen']);
});

test('expiring drivers are raised in the closing races and must be settled before the last one', () => {
  assert.deepEqual([23, 4, 3, 2, 1, 0].map(expiry.contractDecisionStage), ['none', 'none', 'ask', 'ask', 'must-decide', 'none']);
  assert.equal(expiry.endsWithSeason(3, 3), true);
  assert.equal(expiry.endsWithSeason(26, 3), false);
});
