// Fixes from the review of the pit wall and race screens.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { newCareer, startNextRace, saveForReal, reopen } = require('./helpers/real-game.cjs');
const history = loadTs('src/app/domain/driver-history.ts');
const biography = loadTs('src/app/domain/driver-biography.ts');
const outlines = loadTs('src/app/domain/track-outlines.ts');

test('picking a pit option closes the pop-up the way the close button does', () => {
  const game = newCareer('Williams', 5);
  startNextRace(game, false);
  game.nextRaceLap();
  game.pwPitPaused = true;
  game.pwOpenPit(game.strategyPlannerDrivers[0].name);
  let toggled = 0;
  const toggle = game.toggleStrategyPlanner;
  game.toggleStrategyPlanner = function () { toggled++; return toggle.call(this); };
  game.applyStrategyPlan({ key: 'pit', title: 'Pit now', netSeconds: 0 });
  assert.equal(toggled, 1);
  assert.equal(game.strategyPlannerOpen, false);
  assert.equal(game.pwPitPaused, false, 'the pop-up no longer holds the race');
});

test('a new race is worked out with the modes planned for it, not the last race', () => {
  const game = newCareer('Williams', 5);
  const [driver] = game.fantasyDriverAssets.map(asset => game.driverName(asset));
  game.raceBattleByDriver = { [driver]: 'defend' };
  game.racePaceByDriver = { [driver]: 'conserve' };
  game.plannedBattleMode = 'attack';
  game.pwPitPaused = true;
  const seen = new Set();
  const battleModeFor = game.battleModeFor;
  game.battleModeFor = function (name) { const mode = battleModeFor.call(this, name); if (name === driver && !this.pendingRace) seen.add(mode); return mode; };
  startNextRace(game, false);
  assert.deepEqual([...seen], ['attack']);
  assert.equal(game.pwPitPaused, false, 'a new race never starts with the pit pop-up pause left over');
});

test('the Madrid round draws the Madring outline', () => {
  assert.ok(outlines.trackOutlineFor('Madring street circuit'));
  assert.equal(outlines.trackOutlineFor('Madring street circuit'), outlines.trackOutlineFor('Madrid IFEMA'));
});

test('the race plan modes come back after a reload', () => {
  const game = newCareer('Williams', 5);
  game.plannedPaceMode = 'push';
  game.plannedBattleMode = 'attack';
  saveForReal(game);
  const again = reopen(game);
  assert.deepEqual([again.plannedPaceMode, again.plannedBattleMode], ['push', 'attack']);
});

test('wins by your own drivers count in their history and first-win moment', () => {
  const archive = [{ year: 2026, driverStandings: [{ name: 'Alex Albon', team: 'Williams', points: 120 }],
    raceResults: [{ name: 'Chinese', winner: 'Alex Albon (Your Team)', driverResults: [{ name: 'Alex Albon' }] }] }];
  const rows = history.driverHistory('Alex Albon', archive, 2027);
  assert.equal(rows.find(row => row.year === 2026).wins, 1);
  const moments = biography.careerMoments('Alex Albon', rows, 2026, archive, [], 2027).map(moment => moment.text);
  assert.ok(moments.includes('First win: Chinese GP'), moments.join(' | '));
});
