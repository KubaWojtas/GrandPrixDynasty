const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds persistent career calendar and bounded day advancement', () => {
  for (const token of ['careerCalendarDateIso', 'advanceCareerDays(days:number=1)', 'advanceToNextCalendarEvent()', 'calendarCanAdvance', 'careerCalendarNews']) assert.ok(ts.includes(token), `missing ${token}`);
  assert.match(ts, /Math\.max\(1,Math\.min\(60,Math\.floor\(days\)\|\|1\)\)/);
  assert.match(ts, /careerCalendarDateIso:this\.careerCalendarDateIso/);
});

test('Prevents time skipping through active race sessions and unresolved decisions', () => {
  assert.match(ts, /!this\.liveRaceActive && !this\.pendingRace && !this\.qualifyingStage/);
  assert.match(ts, /!decision \|\| decision\.resolved/);
});

test('Replaces immediate season rollover with a 28-day off-season', () => {
  assert.match(ts, /beginCareerOffseason\(\): void/);
  assert.match(ts, /this\.offseasonDaysRemaining=28/);
  assert.match(ts, /continueAfterSeasonAwards\(\): void[^\n]*beginCareerOffseason\(\)/);
  assert.match(html, /START 28-DAY OFF-SEASON/);
});

test('Exposes readable calendar controls and paddock news on Career HQ', () => {
  assert.match(html, /home-calendar/);
  assert.match(html, /\+1 day/);
  assert.match(html, /\+1 week/);
  assert.match(html, /Go to race week/);
  assert.match(css, /Calendar-driven career flow/);
});
