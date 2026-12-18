const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('calendar and inbox have their own dock destinations and persist as valid tabs', () => {
  assert.match(app, /activeTab === 'calendar'/);
  assert.match(app, /activeTab === 'inbox'/);
  assert.match(app, /\['career','race','standings','analysis','calendar','inbox'\]\.includes\(parsed\.activeTab\)/);
  assert.match(app, /careerMail:this\.careerMail/);
});

test('calendar includes revised 2026 race dates and explicitly identifies cancelled rounds', () => {
  assert.match(app, /readonly realWorldCalendar: RealWorldCalendarEvent\[\]/);
  assert.match(app, /date:'21–23 Aug',country:'Netherlands'/);
  assert.match(app, /status:'Cancelled'/);
  assert.match(app, /The game season has 23 rounds/);
  assert.match(app, /readonly calendar = \[([\s\S]*?)\n  \];/);
  assert.match(app, /get seasonRaceCount\(\): number \{ return this\.calendar\.length; \}/);
});

test('training availability is calculated from calendar gaps and short turnarounds block conditioning', () => {
  assert.match(app, /get calendarTrainingDays\(\): number/);
  assert.match(app, /calendarTrainingDays < 10/);
  assert.match(app, /driverTrainingUsed/);
  assert.match(app, /One training decision per driver in each window/);
});

test('recovery and conditioning decisions affect health, fitness, and the finance ledger', () => {
  assert.match(app, /trainDriver\(name:string, programme:'recovery'\|'conditioning'\)/);
  assert.match(app, /status\.lapPenalty=Math\.max\(0,status\.lapPenalty-0\.08\)/);
  assert.match(app, /Driver conditioning programme · \$\{name\}/);
  assert.match(app, /driverConditioning\[name\]=Math\.min\(3/);
  assert.match(app, /this\.driverConditioningValue\(name\)\*0\.08/);
});

test('inbox records race and medical messages and supports unread filtering', () => {
  assert.match(app, /addCareerMail\('race', 'Race engineering'/);
  assert.match(app, /addCareerMail\('medical','Team doctor'/);
  assert.match(app, /get unreadMailCount\(\): number/);
  assert.match(app, /mailFilter==='unread'/);
  assert.match(app, /openCareerMail\(id:string\)/);
});

test('calendar, training and inbox have responsive styles', () => {
  assert.match(css, /\.calendar-race-list/);
  assert.match(css, /\.career-mail-card/);
  assert.match(css, /\.driver-training-grid/);
});
