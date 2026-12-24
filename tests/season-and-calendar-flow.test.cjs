const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const ts = require('./helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const body = (signature) => {
  const start = ts.indexOf(signature);
  assert.notEqual(start, -1, `missing ${signature}`);
  return ts.slice(start, ts.indexOf('\n  }\n', start));
};

test('the next race never points past the end of the calendar once the season is complete', () => {
  // A hard-coded index of 23 on a 23-race calendar left nextRace undefined after the final race, which crashed
  // Career HQ half-way through rendering (empty red buttons, missing points and leaderboards).
  assert.match(ts, /get nextRace\(\)[^\n]*this\.calendar\[Math\.max\(0,Math\.min\(this\.completedRaces\.length,this\.calendar\.length-1\)\)\]/);
  assert.doesNotMatch(ts, /completedRaces\.length,\s*2[34]\)/);
});

test('the calendar cannot advance past race day until that Grand Prix has been run', () => {
  assert.match(ts, /get calendarRaceDayReached\(\): boolean \{ if\(this\.seasonComplete\)return false; const raceDay=this\.calendarDateIsoForRound\(this\.nextRound\); return !!raceDay && this\.careerCalendarDateIso>=raceDay; \}/);
  assert.match(ts, /get calendarCanAdvance\(\): boolean \{[^\n]*return !this\.calendarRaceDayReached && /);
  const advance = body('advanceCareerDays(days:number=1, stopForDecisions=false): void {');
  assert.match(advance, /if\(this\.calendarRaceDayReached\)\{this\.calendarAdvanceNotice=`Race day: [^`]*Run the Grand Prix before advancing the calendar\.`;return;\}/);
  // Stops are "on or after", so a multi-day jump can never step over the race weekend.
  assert.match(advance, /if\(completedDate&&this\.careerCalendarDateIso>=completedDate\)\{this\.calendarAdvanceNotice=`Race day: [^`]*`;break;\}/);
  assert.match(advance, /if\(this\.careerCalendarDateIso>=raceStart\)\{this\.calendarAdvanceNotice=`Race week has arrived: [^`]*`;break;\}/);
  assert.doesNotMatch(advance, /careerCalendarDateIso===(raceStart|completedDate)/);
});

test('the full-season simulation lives through the calendar and ends the day after the final race', () => {
  const sim = body('simulateFullSeason(): void {');
  assert.ok(sim.indexOf('this.simulateCalendarDaysTo(raceDay)') < sim.indexOf('this.runQualifying()'), 'days pass before each race weekend');
  assert.match(sim, /const finalRaceDay = this\.calendarDateIsoForRound\(this\.seasonRaceCount\);/);
  assert.match(sim, /dayAfter\.setUTCDate\(dayAfter\.getUTCDate\(\) \+ 1\); this\.simulateCalendarDaysTo\(/);
  const days = body('simulateCalendarDaysTo(targetIso: string): void {');
  assert.match(days, /this\.processCareerCalendarDay\(date\);/, 'each simulated day does its daily work');
  assert.match(days, /guard < 400/, 'the loop is bounded');
});
