const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const pu = loadTs('src/app/domain/power-unit-allocation.ts');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

test('four engines and gearboxes per season are free; the fifth costs grid places', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(pu.enginePenaltyFor), [0, 0, 0, 5, 5]);
  assert.deepEqual([0, 1, 2, 3].map(pu.gearboxPenaltyFor), [0, 0, 0, 3]);
});

test('AI teams change worn or failed engines and pay penalties only beyond the allocation', () => {
  const worn = { ...pu.freshAiPowerUnit(), engineWearPercent: 90 };
  const first = pu.planAiPowerUnit(worn, { team: 'Haas', engineFailed: false, remainingRaces: 10 });
  assert.equal(first.newEngine, true);
  assert.equal(first.penalty, 0);
  assert.equal(first.state.engineWearPercent, 0);
  const fifth = pu.planAiPowerUnit({ ...worn, engineReplacements: 3 }, { team: 'Haas', engineFailed: false, remainingRaces: 10 });
  assert.equal(fifth.penalty, 5);
  assert.equal(fifth.state.gridPenaltyNextRace, 5);
  const fresh = pu.planAiPowerUnit({ ...pu.freshAiPowerUnit(), engineWearPercent: 30 }, { team: 'Haas', engineFailed: false, remainingRaces: 10 });
  assert.equal(fresh.newEngine, false);
  const failed = pu.planAiPowerUnit({ ...pu.freshAiPowerUnit(), engineWearPercent: 30 }, { team: 'Haas', engineFailed: true, remainingRaces: 10 });
  assert.equal(failed.newEngine, true);
  const stretched = pu.planAiPowerUnit({ ...pu.freshAiPowerUnit(), engineWearPercent: 80, engineReplacements: 3 }, { team: 'Haas', engineFailed: false, remainingRaces: 1 });
  assert.equal(stretched.newEngine, false, 'the last engine is stretched over the final races');
});

test('AI wear is carried into every race, settled after it, penalised on the grid and saved', () => {
  const units = read('src/app/features/power-units.feature.ts');
  assert.match(units, /const ai = this\.aiPowerUnits\[entry\.name\];/);
  assert.match(units, /settleAiPowerUnits\(this: AppComponent, completed: Race\)/);
  assert.match(read('src/app/features/race-finish.feature.ts'), /this\.settleAiPowerUnits\(completed\);/);
  assert.match(read('src/app/features/race-simulation.feature.ts'), /for \(const \[name, ai\] of Object\.entries\(this\.aiPowerUnits\)\)/);
  assert.match(read('src/app/domain/save-load.ts'), /'aiPowerUnits'/);
  assert.match(read('src/app/features/season-rollover.feature.ts'), /this\.aiPowerUnits = \{\};/);
});

test('awkward race moments are gone', () => {
  assert.match(read('src/app/features/live-race.feature.ts'), /adjacent && gap <= 1\.2 && !recentTeamOrders && lap >= Math\.max\(8, Math\.round\(totalLaps \* 0\.3\)\)/);
  assert.match(require('./helpers/component-source.cjs').readComponentSource('src/app/app.component.ts'), /decidedRecently\('driver-conflict'\)/);
  assert.doesNotMatch(read('src/app/features/race-finish.feature.ts'), /fantasy drivers/);
  assert.match(read('src/app/features/race-finish.feature.ts'), /neutralisedPitCall\(this: AppComponent, kind: 'safety-car' \| 'vsc'\)/);
  assert.match(read('src/app/features/power-units.feature.ts'), /\?\? this\.strategyChartStartingTyre; \}/, 'default tyre follows the engineer plan');
  assert.match(read('src/app/features/race-simulation.feature.ts'), /this\.strategyCustomLap\(this\.customStrategyPitLapOne\) \|\| lapPace\.bestOneStopLap\(laps, this\.strategyWearFactor/);
  assert.match(read('src/app/features/dock.feature.ts'), /key: 'service', label: 'Check car wear'/);
  const mail = read('src/app/features/career-mail.feature.ts');
  assert.match(mail, /Weekend goal: \$\{/);
  assert.match(mail, /`\$\{rival\.name\} sporting director`/);
});

test('teammates rarely touch when allowed to race', () => {
  const finish = read('src/app/features/race-finish.feature.ts');
  assert.match(finish, /const TEAMMATE_CONTACT_RACING = 0\.1;/);
  assert.match(finish, /const TEAMMATE_CONTACT_DEFIANT = 0\.25;/);
  assert.match(finish, /raceSeed\(\) < \(defiance \? TEAMMATE_CONTACT_DEFIANT : TEAMMATE_CONTACT_RACING\)/);
  assert.match(read('src/app/features/race-call.feature.ts'), /'1 in 10 that they touch'/);
});
