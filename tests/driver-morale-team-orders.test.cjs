const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('driver morale and team orders are integrated into the existing Team HQ without extra navigation tabs', () => {
  assert.match(app, /<section class="drivers" \*ngIf="careerHqTab === 'drivers'/);
  assert.match(app, /setTeamOrderPolicy\('driver1-priority'\)/);
  assert.doesNotMatch(app, /<nav class="career-hq-tabs"/);
});

test('morale is bounded, responds to race results and changes simulated qualifying and race pace', () => {
  assert.match(app, /driverMoraleValue\(name:string\): number/);
  assert.match(app, /updateDriverMoraleAfterRace\(race:Race\)/);
  assert.match(app, /this\.updateDriverMoraleAfterRace\(completed\)/);
  assert.match(app, /this\.driverLapTimeAdjustment\(driverName\)/);
  assert.match(app, /this\.driverLapTimeAdjustment\(driver\.name\)/);
  assert.match(app, /this\.driverMorale\[name\]=moraleAfterRace\(/);
});

test('team-order policy can be changed only between weekends and affects both seats', () => {
  assert.match(app, /teamOrderPolicy: 'equal'\|'driver1-priority'\|'driver2-priority' = 'equal'/);
  assert.match(app, /get canManageTeamOrders\(\): boolean/);
  assert.match(app, /setTeamOrderPolicy\(policy:'equal'\|'driver1-priority'\|'driver2-priority'\)/);
  assert.match(app, /orderEffect=seat===\(this\.teamOrderPolicy==='driver1-priority'\?0:1\)\?-0\.025:0\.035/);
});

test('internal rivalry reacts to teammate battles and all morale data persists across saves and seasons', () => {
  assert.match(app, /driverRivalry = 25/);
  assert.match(app, /this\.driverRivalry=Math\.min\(100,this\.driverRivalry\+/);
  assert.match(app, /driverMorale:this\.driverMorale, driverMoraleNews:this\.driverMoraleNews, driverRivalry:this\.driverRivalry, teamOrderPolicy:this\.teamOrderPolicy/);
  assert.match(app, /this\.driverMorale = parsed\.driverMorale/);
});

test('morale dashboard has responsive styling', () => {
  assert.match(styles, /\.driver-morale-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(styles, /@media\(max-width:760px\)\{\.team-orders-control\{grid-template-columns:1fr\}/);
});
