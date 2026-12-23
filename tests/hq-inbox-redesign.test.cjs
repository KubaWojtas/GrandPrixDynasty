const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const app = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync('src/styles.css', 'utf8');

test('Gives Team, Development and History dedicated navigation destinations', () => {
  for (const tab of ['team', 'development', 'history']) assert.match(app, new RegExp(`activeTab === '${tab}'`));
  assert.match(app, /activeTab === 'career' \|\| activeTab === 'team' \|\| activeTab === 'drivers' \|\| activeTab === 'staff' \|\| activeTab === 'development' \|\| activeTab === 'history'/);
  assert.match(app, /careerHqTab='team'/);
  assert.match(app, /careerHqTab='development'/);
  assert.match(app, /careerHqTab = 'seasonFinance'/);
  assert.match(app, /navigateDock\('season','careerHistory'\)/);
});

test('Archives a detailed race report in the persistent career inbox', () => {
  assert.match(app, /reportText\?:string/);
  assert.match(app, /raceReportMail\.reportText = this\.buildRaceDebriefReport\(completed\)/);
  assert.match(app, /buildRaceDebriefReport\(race: Race\): string/);
  assert.match(app, /careerMail:this\.careerMail/);
  assert.match(app, /mailFilter='race'/);
  assert.match(app, /Read the report in your inbox/);
  assert.match(app, /class="inbox-read" aria-label="Message preview"/);
  assert.match(app, /\*ngIf="mail\.reportText"/);
});

test('Keeps navigation usable with the expanded tab set on narrow screens', () => {
  assert.match(css, /grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
  assert.match(css, /\.app-shell > \.main\{padding-bottom:132px\}/);
});
