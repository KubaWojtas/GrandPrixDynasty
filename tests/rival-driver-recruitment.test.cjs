const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes a rival driver recruitment watch', () => {
  assert.match(app, /get rivalDriverRecruitmentWatch\(\)/);
  assert.match(app, /<h2>Drivers who might move<\/h2>/);
  assert.match(app, /rivalDriverRecruitmentWatch\.slice\(0,6\)/);
});

test('recruitment risk combines contract horizon, age, morale, seat strength and team results', () => {
  assert.match(app, /contractPressure=contractRaces===0\?30/);
  assert.match(app, /agePressure=profile\.age>=38\?24/);
  assert.match(app, /moralePressure=morale<35\?18/);
  assert.match(app, /performancePressure=driver\.rating<average-3\?12/);
  assert.match(app, /resultPressure=teamPosition>=8\?12/);
});

test('free-agent board excludes retired drivers and the user team drivers', () => {
  assert.match(app, /currentTeam==='Free Agent'&&!this\.driverCareerProfile\(driver\.name\)\.retired&&!this\.driverAlreadyOnMyTeam\(driver\)/);
  assert.match(app, /get rivalDriverMarketFreeAgents\(\)/);
});

test('driver market view shows contract horizon, free agents and recent paddock moves', () => {
  assert.match(app, /rivalDriverMarketFreeAgents\.slice\(0,4\)/);
  assert.match(app, /recentRivalDriverMarketStories/);
  assert.match(app, /'contract ends this season'/);
});

test('Market intelligence has responsive styling and reduced-motion support', () => {
  assert.match(css, /Dynamic driver market and rival recruitment intelligence/);
  assert.match(css, /\.rival-driver-watch-list > article\.driver-risk-hot/);
  assert.match(css, /@media \(max-width: 560px\)/);
  assert.match(css, /prefers-reduced-motion: reduce/);
});
