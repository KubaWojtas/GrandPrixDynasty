const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('driver relations UI lives in the existing Team HQ and supports private conversations', () => {
  assert.match(app, /driversTab === 'talks'/);
  assert.match(app, /beginDriverTalk\(name, topic\.id\)/);
  assert.match(app, /finishDriverTalk\(/);
  assert.match(app, /Discuss their future/);
  assert.match(app, /Demand commitment/);
});

test('driver relationship profiles track loyalty, motivation, ambition and retirement concern', () => {
  assert.match(app, /type DriverRelationProfile = \{ name:string; loyalty:number; motivation:number/);
  assert.match(app, /retirementConcern:number/);
  assert.match(app, /driverRelation\(name:string\)/);
});

test('driver conversations produce persisted consequences and inbox stories', () => {
  assert.match(app, /this\.driverRelationsNews=\[/);
  assert.match(app, /this\.addCareerMail\('management','Driver relations'/);
  assert.match(app, /driverRelations:this\.driverRelations/);
  assert.match(app, /driverRelationsNews:this\.driverRelationsNews/);
  assert.match(app, /parsed\.driverRelations/);
});

test('retirement is dynamic, includes rare career-ending injury and has no hard age cutoff', () => {
  assert.match(app, /const retirementRisk=0\.0015\+ageRisk/);
  assert.match(app, /career-ending-injury/);
  assert.match(app, /life-outside-racing/);
  assert.match(app, /Retired from the cockpit to explore a leadership role/);
  assert.doesNotMatch(app, /profile\.age>=42/);
});

test('driver conversations and relationship indicators have responsive styling', () => {
  assert.match(css, /\.driver-relations-panel/);
  assert.match(css, /@media\(max-width:760px\)\{\.driver-relations-summary/);
});
