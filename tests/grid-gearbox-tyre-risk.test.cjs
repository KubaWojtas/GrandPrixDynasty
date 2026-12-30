const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('Preserves qualifying classification and applies component penalties when race grid is built', () => {
  assert.match(app, /Store the actual qualifying classification\. Penalties apply when the race grid is built/);
  assert.match(app, /const grid = this\.startingOrder\(\)\.map\(result => \(\{\.\.\.result\}\)\)/);
  assert.match(app, /startingOrder\(\): Result\[\] \{ return this\.lowerLeague && this\.sprintPending\(\) \? [^:]+ : this\.qualifyingDisplayResults; \}/);
  assert.match(app, /state\.gridPenaltyNextRace = 0/);
  assert.match(app, /startingGridPosition:entry\.gridPosition/);
  assert.match(app, /Starts the race from P\{\{ raceGridPositionForResult\(q\) \}\}/);
});

test('Repairs saved Qualifying results that already had penalties baked in', () => {
  assert.match(app, /migrateLegacyQualifyingPenalties\(\)/);
  assert.match(app, /if \(this\.pendingRace \|\| this\.qualifyingRound !== this\.nextRound\) return/);
  assert.match(app, /index - 5/);
  assert.match(app, /gridPenaltyNextRace = Math\.max\(5/);
});

test('Provides gearbox replacement with its own wear reset and grid penalty', () => {
  assert.match(app, /gearboxReplacements: number/);
  assert.match(app, /canReplaceGearbox\(asset: FantasyAsset\)/);
  assert.match(app, /const penalty = allocation\.gearboxPenaltyFor\(state\.gearboxReplacements\);\n    state\.gearboxWearPercent = 0; state\.gearboxReplacements \+= 1; state\.gridPenaltyNextRace \+= penalty/);
  assert.match(app, /replaceGearbox\(asset\)/);
});

test('Makes tyre failure and lock-up risk severe below 20% condition', () => {
  assert.match(app, /: tyreLife\.punctureRisk\(priorTyreCondition\)/);
  const { punctureRisk } = require('./helpers/load-ts.cjs').loadTs('src/app/domain/tyre-life.ts');
  assert.ok(Math.abs(punctureRisk(15) - 0.08) < 1e-9 && Math.abs(punctureRisk(20) - 0.024) < 1e-9 && punctureRisk(25.1) === 0);
  assert.match(app, /Math\.max\(0, 20 - tyreConditionPercent\) \* 0\.006/);
  assert.match(app, /lock-ups, punctures and major time loss are now highly likely/);
});

test('Introduces per-driver component wear variation', () => {
  assert.match(app, /const nameStress = this\.hash\(entry\.powerUnitKey \?\? entry\.name\) % 9/);
  assert.match(app, /nameStress \* 0\.008/);
  assert.match(app, /\(nameStress % 5\) \* 0\.014/);
});
