const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Stores power-unit state with a unique drafted-asset key', () => {
  assert.match(app, /powerUnitKey\(asset: FantasyAsset\): string \{ return `\$\{asset\.name\}\|\$\{asset\.season \?\? 'current'\}\|\$\{asset\.constructorName \?\? asset\.detail\}`; \}/);
  assert.match(app, /powerUnitStates\[entry\.powerUnitKey \?\? entry\.name\]/);
  assert.match(app, /powerUnitKey:this\.powerUnitKey\(asset\)/);
});

test('Applies penalties to grid order and shows the starting grid on race timing', () => {
  assert.match(app, /const grid = this\.startingOrder\(\)\.map\(result => \({\.\.\.result}\)\)/);
  assert.match(app, /startingOrder\(\): Result\[\] \{ return this\.lowerLeague && this\.sprintPending\(\) \? [^:]+ : this\.qualifyingDisplayResults; \}/);
  assert.match(app, /GRID PENALTY: \${name} drops/);
  assert.match(app, /raceGridPositionForResult/);
  assert.match(app, /starts P\{\{ raceGridPositionForResult\(q\) \}\} · grid penalty/);
  assert.match(app, /startingGridPosition:entry\.gridPosition/);
  assert.match(app, /<small>from <ng-container \*ngFor="let driver of fantasyDriverAssets; let last = last">P\{\{ startingGridPosition\(driver\) \}\}/);
  assert.match(app, /<th>Pos<\/th><th>Grid<\/th><th>Driver<\/th>/);
});

test('Increases risk for overdue tyres and adds tyre warnings', () => {
  assert.doesNotMatch(app, /overdueStint/, 'tyre age alone no longer causes punctures; the planned stint lengths are safe');
  assert.match(app, /: tyreLife\.punctureRisk\(priorTyreCondition\)/);
  const { punctureRisk } = require('./helpers/load-ts.cjs').loadTs('src/app/domain/tyre-life.ts');
  assert.ok(Math.abs(punctureRisk(15) - 0.08) < 1e-9 && Math.abs(punctureRisk(20) - 0.024) < 1e-9 && punctureRisk(25.1) === 0);
  assert.match(app, /TYRE WARNING:/);
  assert.match(app, /TYRE CRITICAL:/);
});

test('Logs additional live race events', () => {
  assert.match(app, /TRACK LIMITS:/);
  assert.match(app, /LATE-RACE PRESSURE:/);
});
