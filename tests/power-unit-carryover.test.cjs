const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('Persists power-unit condition in the local career save', () => {
  assert.match(app, /powerUnitStates:this\.powerUnitStates/);
  assert.match(app, /this\.powerUnitStates = parsed\.powerUnitStates \?\? \{\}/);
  assert.match(app, /carryPowerUnitWearIntoRace\(race: Race\)/);
  assert.match(app, /state\.engineWearPercent = Math\.min\(100, entry\.engineWearPercent/);
  assert.match(app, /state\.gearboxWearPercent = Math\.min\(100, entry\.gearboxWearPercent/);
});

test('Engine wear and gearbox wear are carried into the next race telemetry', () => {
  assert.match(app, /entry\.engineWearPercent = Math\.min\(100, state\.engineWearPercent \+ \(entry\.engineWearPercent \?\? snapshot\.lap \* PLANNED_ENGINE_WEAR_PER_LAP\)\)/);
  assert.match(app, /entry\.gearboxWearPercent = Math\.min\(100, state\.gearboxWearPercent \+ \(entry\.gearboxWearPercent \?\? snapshot\.lap \* PLANNED_GEARBOX_WEAR_PER_LAP\)\)/);
  assert.match(app, /engineWearPercent >= 100/);
  assert.match(app, /mechanicalFailure \|\| state\.engineWearPercent >= 100/);
});

test('Requires a failed engine to be replaced and replacement adds a five-place penalty', () => {
  assert.match(app, /if \(this\.fantasyDriverAssets\.some\(asset => this\.powerUnitState\(asset\)\.engineBroken\)\)/);
  assert.match(app, /if \(broken\) \{ const penalty = enginePenaltyFor\(this\.powerUnitState\(broken\)\.engineReplacements\); this\.toast = `Replace the failed engine of/);
  assert.match(app, /const penalty = allocation\.enginePenaltyFor\(state\.engineReplacements\);\n    state\.engineWearPercent = 0; state\.engineBroken = false; state\.engineReplacements \+= 1; state\.gridPenaltyNextRace \+= penalty/);
  assert.match(app, /const penalty = state\.gridPenaltyNextRace/);
  assert.match(app, /const grid = this\.qualifyingDisplayResults\.map\(result => \({\.\.\.result}\)\)/);
  assert.match(app, /grid\.splice\(newIndex, 0, driver\)/);
  assert.match(app, /Store the actual qualifying classification/);
});

test('Exposes pre-weekend component management and explains tyre resets', () => {
  assert.match(app, /Power unit health/);
  assert.match(app, /Wear carries over between races; tyres start fresh each weekend\./);
  assert.match(app, /'REPLACE FAILED ENGINE' : 'FIT NEW ENGINE' \}\} · \{\{ enginePenaltyLabel\(asset\) \}\}/);
  assert.match(app, /replaceGearbox\(asset: FantasyAsset\)/);
  assert.match(app, /'REPLACE GEARBOX' : 'FIT NEW GEARBOX' \}\} · \{\{ gearboxPenaltyLabel\(asset\) \}\}/);
  assert.match(css, /\.power-unit-grid/);
  assert.match(css, /@media\(max-width:760px\)\{\.power-unit-grid\{grid-template-columns:1fr\}\}/);
});
