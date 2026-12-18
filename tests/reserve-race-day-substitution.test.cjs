const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('race-day substitution UI requires an explicit unavailable-driver confirmation', () => {
  assert.match(app, /reserve-substitution-panel/);
  assert.match(app, /Yes, this driver can't race this weekend/);
  assert.match(app, /\[disabled\]="!canSubstituteReserve"/);
});

test('emergency reserve cover is limited to pre-qualifying windows and a single active substitution', () => {
  assert.match(app, /get canSubstituteReserve\(\): boolean \{[^}]*this\.qualifyingRound !== this\.nextRound[^}]*!this\.raceDaySubstitution[^}]*this\.driverUnavailableConfirmed/s);
  assert.match(app, /this\.recordFinance\(`Emergency reserve cover · \$\{reserve\.name\} for \$\{unavailableDriverName\}`,fee,'expense',this\.nextRound\)/);
});

test('reserve rating is applied to the race seat temporarily and regular asset is restored after classification', () => {
  assert.match(app, /this\.fantasyRoster\[rosterIndex\] = \{\.\.\.originalAsset,name:reserve\.name,displayName:reserve\.name,detail:`[^`]+`,rating:reserve\.rating/s);
  assert.match(app, /this\.commitRace\(race\);\s*this\.restoreRaceDaySubstitution\(\);/);
  assert.match(app, /restoreRaceDaySubstitution\(\): void/);
});

test('substitution state and selected reserve persist in the career save', () => {
  assert.match(app, /raceDaySubstitution:this\.raceDaySubstitution/);
  assert.match(app, /const cover = parsed\.raceDaySubstitution/);
  assert.match(app, /originalAsset:cover\.originalAsset/);
});

test('unavailable driver keeps their contract salary while substitute is temporary', () => {
  assert.match(app, /const contractDriver = isEmergencyReserve \? this\.raceDaySubstitution!\.originalAsset : driver/);
  assert.match(app, /annual salary instalment\$\{isEmergencyReserve \? ' · unavailable' : ''\}/);
});

test('emergency substitution layout adapts to narrow screens', () => {
  assert.match(css, /\.reserve-substitution-controls/);
  assert.match(css, /@media\(max-width:600px\)\{\.reserve-substitution-controls/s);
});
