const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ts = require('./helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const cover = ts.slice(ts.indexOf('  processRivalEmergencyCover(race:Race):void {'), ts.indexOf('    for(const team of this.constructors.filter(item=>item.name!==this.selectedCareerConstructorName)){', ts.indexOf('  processRivalEmergencyCover(race:Race):void {')));

test('a finished rival injury cover is not processed again', () => {
  // Re-running finished covers put the original driver into any seat their old stand-in later took,
  // so one driver raced both of a team's cars (seen with Aston Martin in a simulated season).
  assert.match(cover, /if\(cover\.lastProcessedKey===key\|\|cover\.roundsRemaining<=0\)continue;/);
  assert.match(ts, /this\.raceSeats\(\)\.has\(cover\.originalDriver\.name\)\)return/);
});

test('loading a save repairs a driver who holds two seats', () => {
  assert.match(ts, /team\.drivers = drivers\.map\([^\n]*\) as \[Driver,Driver\]; \} this\.repairDuplicateLineupDrivers\(\); \}/);
  const repair = ts.slice(ts.indexOf('  repairDuplicateLineupDrivers(): void {'));
  assert.match(repair, /if \(!seen\.has\(driver\.name\)\) \{ seen\.add\(driver\.name\); return; \}/);
  assert.match(repair, /this\.originalConstructorLineups\[team\.name\]/);
  assert.match(repair, /item\.currentTeam === 'Free Agent'/);
});
