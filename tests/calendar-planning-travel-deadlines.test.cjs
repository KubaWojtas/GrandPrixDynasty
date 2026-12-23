const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('the 2026 season has 23 rounds, 2027 has 24, and all season progression uses the shared count', () => {
  const seasons = require('./helpers/load-ts.cjs').loadTs('src/app/domain/start-seasons.ts');
  assert.equal(seasons.startSeason(2026).races.length, 23);
  assert.equal(seasons.startSeason(2027).races.length, 24);
  assert.match(app, /readonly calendar: \{name:string;country:string;circuit:string\}\[\] = startSeasons\.startSeason/);
  assert.match(app, /get seasonRaceCount\(\): number \{ return this\.calendar\.length; \}/);
  assert.match(app, /get seasonComplete\(\): boolean \{ return this\.completedRaces\.length >= this\.seasonRaceCount; \}/);
  assert.match(app, /const racesToSimulate = this\.seasonRaceCount - this\.completedRaces\.length/);
});

test('future-season dates are editable, validated, and saved by year', () => {
  assert.match(app, /<h2>Next season's dates<\/h2>/);
  assert.match(app, /\(ngModelChange\)="setFutureCalendarDate\(i \+ 1, \$event\)"/);
  assert.match(app, /calendarDatesByYear:this\.calendarDatesByYear/);
  assert.match(app, /calendarDatesByYear=\(parsed\.calendarDatesByYear/);
  assert.match(app, /Each Grand Prix must be at least 7 days apart/);
  assert.match(app, /Race dates must be Sundays/);
  assert.match(app, /resetFutureCalendarPlan\(\)/);
});

test('travel buffer reduces usable training days and conditions the available programmes', () => {
  assert.match(app, /get travelDaysRequired\(\): number/);
  assert.match(app, /get travelRestrictionLabel\(\): string/);
  assert.match(app, /days-3-this\.travelDaysRequired/);
  assert.match(app, /calendarTrainingDays<10/);
  assert.match(app, /Intensive conditioning needs at least 10 available days/);
});

test('R&D projects expose delivery dates calculated against the configured calendar', () => {
  assert.match(app, /developmentDueDate\(project:DevelopmentProject\)/);
  assert.match(app, /developmentDaysRemaining\(project:DevelopmentProject\)/);
  assert.match(app, /on the car around \{\{ developmentDueDate\(project\) \}\}/);
  assert.match(app, /developmentDaysRemaining\(project\) \}\} days/);
});

test('calendar planner has responsive styling', () => {
  assert.match(css, /@media\(max-width:760px\)/);
});
