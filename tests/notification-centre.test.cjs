const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('Removes the redundant notification-centre UI in favour of Inbox correspondence', () => {
  assert.doesNotMatch(app, /notification-launcher/);
  assert.doesNotMatch(app, /notification-center-backdrop/);
  assert.doesNotMatch(app, /aria-labelledby="notification-center-title"/);
});

test('the retained mail model still tracks unread messages and unresolved decisions', () => {
  assert.match(app, /for \(const mail of this\.careerMail\) if \(!mail\.read \|\| \(mail\.action && !mail\.action\.resolved\)\)/);
  assert.match(app, /Decision required/);
  assert.match(app, /get filteredCareerMail/);
});

test('notification centre surfaces contract, power-unit, staff and sponsor risks', () => {
  assert.match(app, /Contract decision: \$\{name\}/);
  assert.match(app, /Power unit: \$\{name\}/);
  assert.match(app, /Outside offer: \$\{move\.staffName\}/);
  assert.match(app, /Sponsor commitment: \$\{deal\.name\}/);
  assert.match(app, /R&D delivery approaching/);
});

test('notification priorities are sorted and list size is bounded', () => {
  assert.match(app, /const rank=\{urgent:0,warning:1,info:2\}/);
  assert.match(app, /\.slice\(0,40\)/);
  assert.match(app, /get urgentNotificationCount\(\)/);
});

test('the existing mail workflow can open messages directly from the Inbox', () => {
  assert.match(app, /openCareerMail\(mail\.id\)/);
  assert.match(app, /this\.expandedCareerMailId=mail\.id/);
});

test('notification centre includes responsive and reduced-motion styles', () => {
  assert.match(css, /\.notification-center/);
  assert.match(css, /@media\(max-width:680px\)/);
  assert.match(css, /prefers-reduced-motion:reduce\).*notification-center/);
});
