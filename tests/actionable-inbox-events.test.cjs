const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('inbox messages can persist actionable decisions and show an opportunities filter', () => {
  assert.match(app, /type CareerMailAction = \{ kind:/);
  assert.match(app, /eventKey\?:string; action\?:CareerMailAction/);
  assert.match(app, /mailFilter='opportunities'/);
  assert.match(app, /get actionableMailCount\(\): number/);
  assert.match(app, /executeCareerMailAction\(mail\.id\)/);
  assert.match(app, /markInboxRead\(\)/);
});

test('new careers and new seasons create a deduplicated set of management opportunities', () => {
  assert.match(app, /addCareerActionMail\(eventKey:string/);
  assert.match(app, /generateManagementInboxEvents\(\): void/);
  assert.match(app, /Driver reports are sent only by scoutDriver\(\)/);
  assert.match(app, /academy-intake-\$\{this\.seasonYear\}/);
  assert.doesNotMatch(app, /Free-agent approach.*Scout driver/);
  assert.match(app, /sponsor-offer-\$\{sponsor\.id\}/);
  assert.match(app, /regulation-\$\{this\.seasonYear\}/);
  assert.match(app, /rival-intelligence-\$\{this\.seasonYear\}/);
  assert.match(app, /this\.generateManagementInboxEvents\(\)/);
});

test('inbox decisions connect to real driver scouting, academy, sponsor and paddock actions', () => {
  assert.match(app, /this\.scoutDriver\(target,'quick'\)/);
  assert.match(app, /this\.scoutAcademyProspects\(\)/);
  assert.match(app, /this\.recruitAcademyProspect\(prospect\)/);
  assert.match(app, /this\.signSponsor\(offer\)/);
  assert.match(app, /this\.adaptToCurrentRegulation\(\)/);
  assert.match(app, /this\.usePaddockAction\(action\.targetId\)/);
});

test('academy scouting can send a follow-up actionable recruitment message', () => {
  assert.match(app, /academy-prospect-\$\{this\.seasonYear\}-\$\{lead\.id\}/);
  assert.match(app, /kind:'academy-recruit',targetId:lead\.id/);
  assert.match(app, /Recruit prospect/);
});

test('actionable inbox cards and decision buttons have dedicated styling and documentation', () => {
  assert.match(css, /\.career-mail-card\.mail-actionable/);
  assert.match(css, /\.career-mail-action-row/);
});
