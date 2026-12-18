const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('career save is versioned and persists race-settlement keys for idempotent finances', () => {
  assert.match(app, /schemaVersion:4, careerSettledRaceKeys:this\.careerSettledRaceKeys/);
  assert.match(app, /careerSettledRaceKeys = Array\.isArray\(parsed\.careerSettledRaceKeys\)/);
  assert.match(app, /raceSettlementKey\(race: Race\)/);
  const start = app.indexOf('  commitRace(completed: Race): void {');
  const end = app.indexOf('  circuitRaceLaps', start);
  const method = app.slice(start, end);
  assert.match(method, /this\.completedRaces\.some\(race => race\.round === completed\.round\)\) return/);
  assert.match(method, /this\.careerSettledRaceKeys\.includes\(settlementKey\)/);
  assert.match(method, /this\.settleRaceFinances\(completed\)/);
  assert.match(method, /this\.settleDriverContracts\(completed\.round\)/);
});

test('career archive stores final standings, race summaries, finances, upgrades and driver line-up', () => {
  const start = app.indexOf('  startNewYear(): void {');
  const end = app.indexOf('  hash', start);
  const method = app.slice(start, end);
  assert.match(method, /constructorStandings: this\.championshipStandings\.map/);
  assert.match(method, /driverStandings: this\.driverStandings\.map/);
  assert.match(method, /raceResults: this\.completedRaces\.map/);
  assert.match(method, /totalIncome: this\.seasonIncome/);
  assert.match(method, /totalExpenses: this\.seasonExpenses/);
  assert.match(method, /upgradesAtFinish: \{\.\.\.this\.careerUpgrades\}/);
  assert.match(method, /driverLineup: this\.fantasyDriverAssets\.map/);
  assert.match(method, /filter\(season => season\.year !== this\.seasonYear\)/);
});

test('load removes duplicate completed rounds and discards a stale pending race for an already committed round', () => {
  assert.match(app, /\.sort\(\(a,b\) => a\.round-b\.round\)\.filter\(\(race,index,all\) => all\.findIndex\(candidate => candidate\.round === race\.round\) === index\)/);
  assert.match(app, /const pendingRaceRound = this\.pendingRace\?\.round;[\s\S]*this\.completedRaces\.some\(race => race\.round === pendingRaceRound\)/);
  assert.match(app, /this\.pendingRace = null; this\.pendingRaceDecision = null; this\.liveRaceActive = false; this\.liveRaceLap = 0/);
});

test('career archive details are visible but expandable and responsive', () => {
  assert.match(app, /openSections\['season-' \+ season\.year\] = !openSections/);
  assert.match(app, /Top teams: /);
  assert.match(app, /Top drivers: /);
  assert.match(css, /\.career-archive-details/);
  assert.match(css, /\.career-archive-races/);
});
