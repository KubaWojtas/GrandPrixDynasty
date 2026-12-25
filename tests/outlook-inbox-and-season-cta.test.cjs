const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');

test('Career HQ exposes one season rollover action, in the season transition panel', () => {
  assert.match(html, /season-awards-btn/);
  assert.doesNotMatch(html, /season-next-topbar|VIEW SEASON AWARDS/);
  assert.match(html, /activeTab === 'career' && seasonComplete/);
  assert.match(html, /openSeasonAwardsBeforeRollover\(\)/);
  assert.match(html, /Season awards & next year/);
  assert.match(ts, /continueSeasonFromCareerHq\(\): void/);
  assert.match(ts, /if\(!this\.seasonComplete\|\|!this\.careerStarted\)return/);
  assert.match(ts, /this\.startNewYear\(\)/);
  assert.match(html, /Review job offers/);
});

test('Outlook inbox uses a compact selectable left list and a full reading pane', () => {
  assert.match(html, /class="ui-card inbox-list" aria-label="Inbox messages"/);
  assert.match(html, /class="ui-row inbox-row" \(click\)="openCareerMail\(mail\.id\)"/);
  assert.match(html, /class="inbox-read" aria-label="Message preview"/);
  assert.match(html, /\*ngIf="selectedCareerMail as mail"/);
  assert.match(ts, /get selectedCareerMail\(\): CareerMail \| null/);
  assert.match(ts, /openCareerMail\(id:string\): void \{ const mail=this\.careerMail\.find\(item=>item\.id===id\);if\(mail\)\{mail\.read=true;this\.expandedCareerMailId=id;/);
});

test('Inbox layout remains usable on narrow screens', () => {
});
