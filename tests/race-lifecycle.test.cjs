const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Auto Race can be toggled off and will not start without an active race or while a decision is pending', () => {
  const start = source.indexOf('  autoRace(): void {');
  const end = source.indexOf('  stopAutoRace()', start);
  assert.notEqual(start, -1, 'autoRace method exists');
  const method = source.slice(start, end);
  assert.match(method, /if \(this\.autoRaceHandle\) \{ this\.stopAutoRace\(\); this\.showFinish\(\); return; \}/);
  assert.match(method, /if \(!this\.pendingRace \|\| this\.pendingRaceDecision\) return;/);
});

test('Auto Race timer stops on inactive race, missing race, race completion, or pending race-control decision', () => {
  const start = source.indexOf('  autoRace(): void {');
  const end = source.indexOf('  stopAutoRace()', start);
  const method = source.slice(start, end);
  assert.match(method, /!this\.liveRaceActive/);
  assert.match(method, /!this\.pendingRace/);
  assert.match(method, /this\.liveRaceLap >= \(this\.pendingRace\.totalLaps \?\? 0\)/);
  assert.match(method, /this\.pendingRaceDecision/);
  assert.match(method, /this\.stopAutoRace\(\);/);
});

test('Finishing a race is blocked while a race-control decision is pending and stops the timer', () => {
  const start = source.indexOf('  finishRace(): void {');
  const end = source.indexOf('  applyFinalSnapshotClassification', start);
  assert.notEqual(start, -1, 'finishRace method exists');
  const method = source.slice(start, end);
  assert.match(method, /if \(!this\.pendingRace \|\| this\.pendingRaceDecision\) return;/);
  assert.match(method, /this\.stopAutoRace\(\)/);
  assert.match(method, /this\.applyFinalSnapshotClassification\(race\)/);
  assert.match(method, /this\.commitRace\(race\)/);
});

test('Final classification keeps DNFs behind finishers and gives DNFs zero points', () => {
  const start = source.indexOf('  applyFinalSnapshotClassification');
  const end = source.indexOf('  commitRace', start);
  const method = source.slice(start, end);
  assert.match(method, /if \(aDnf !== bDnf\) return aDnf \? 1 : -1/);
  assert.match(method, /result\.status === 'DNF' \? 0/);
  assert.match(method, /race\.fantasyPoints = race\.fantasyResults\.reduce/);
});

test('Race points use the 2026 scoring table without a fastest-lap bonus', () => {
  const raceStart = source.indexOf('  simulateRace(fastForward = false): void {');
  const raceEnd = source.indexOf('  toggleStrategyPlanner(): void {', raceStart);
  const raceMethod = source.slice(raceStart, raceEnd);
  assert.match(raceMethod, /classifyRace\(entries, laps,/);
  const { loadTs } = require('./helpers/load-ts.cjs');
  assert.deepEqual([...loadTs('src/app/domain/classification.ts').POINTS_BY_POSITION], [25, 18, 15, 12, 10, 8, 6, 4, 2, 1]);
  assert.doesNotMatch(raceMethod, /fastestLap && position <= 10 \? 1/);
  const classifyStart = source.indexOf('  applyFinalSnapshotClassification');
  const classifyEnd = source.indexOf('  commitRace', classifyStart);
  const classifyMethod = source.slice(classifyStart, classifyEnd);
  assert.doesNotMatch(classifyMethod, /fastest.*index < 10/);
  assert.match(classifyMethod, /result\.status === 'DNF' \? 0/);
});

test('A completed round cannot be committed twice', () => {
  const start = source.indexOf('  commitRace(completed: Race): void {');
  const end = source.indexOf('  circuitRaceLaps', start);
  const method = source.slice(start, end);
  assert.match(method, /this\.completedRaces\.some\(race => race\.round === completed\.round\)\) return/);
});
