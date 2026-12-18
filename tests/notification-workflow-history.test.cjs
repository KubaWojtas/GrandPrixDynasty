const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('Removes the duplicate notification action centre from the interface', () => {
  assert.doesNotMatch(app, /Inbox remains the full correspondence archive/);
  assert.doesNotMatch(app, /Notification centre/);
  assert.doesNotMatch(app, /notification-center-backdrop/);
});

test('notification centre filters and snoozes non-urgent reminders', () => {
  assert.match(app, /notificationPriorityFilter/);
  assert.match(app, /notificationCategoryFilter/);
  assert.match(app, /snoozeNotification\(item:\{id:string/);
  assert.match(app, /if\(item\.priority==='urgent'\)return/);
});

test('resolved mail decisions are represented in history and can reopen their message', () => {
  assert.match(app, /historyType:'resolved'/);
  assert.match(app, /openHistoryMail\(mailId:string\)/);
  assert.match(app, /this\.expandedCareerMailId=mail\.id/);
});

test('Inbox uses an Outlook-style selectable message list and reading pane', () => {
  assert.match(app, /class="ui-card inbox-list" aria-label="Inbox messages"/);
  assert.match(app, /class="inbox-read" aria-label="Message preview"/);
  assert.match(app, /get selectedCareerMail\(\): CareerMail \| null/);
  assert.match(app, /openCareerMail\(id:string\): void \{ const mail=this\.careerMail\.find\(item=>item\.id===id\);if\(mail\)\{mail\.read=true;this\.expandedCareerMailId=id;/);
});

test('urgent pre-race briefings are red and clearly marked in the message list', () => {
  assert.match(app, /Read before the race/);
  assert.match(app, /\[class\.urgent\]="mail\.action && mail\.action\.kind === 'required-briefing'/);
  assert.match(css, /\.inbox-row\.urgent \.inbox-flag\{color:var\(--ui-accent\)\}/);
  assert.match(css, /\.inbox-row\.unread/);
});
