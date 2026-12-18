const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('career chronicle records championship, team, market, rookie, regulation and rivalry stories', () => {
  assert.match(app, /type CareerChronicleEntry/);
  assert.match(app, /createOffseasonChronicle\(previous:CareerSeasonRecord,year:number,rookies:CareerMarketDriver\[\]\)/);
  for (const category of ['championship', 'team', 'market', 'rookie', 'regulations', 'rivalry']) assert.match(app, new RegExp(`'${category}'`));
});

test('new seasons generate deterministic rookie prospects with ratings, potential and career profiles', () => {
  assert.match(app, /generateSeasonRookies\(year:number\): CareerMarketDriver\[\]/);
  assert.match(app, /rookie-\$\{year\}-\$\{slot\}/);
  assert.match(app, /potential=rookiePotential\(Math\.min\(96,rating\+10/);
  assert.match(app, /this\.driverCareerProfiles\[name\]=\{name,age:/);
  assert.match(app, /this\.driverAttributeProfiles\[name\]=\{name,type,potential,attributes,history:\[\]\}/);
});

test('offseason stories and rookies are created exactly once per season transition', () => {
  assert.match(app, /this\.generateSeasonRookies\(this\.seasonYear\)/);
  assert.match(app, /this\.createOffseasonChronicle\(seasonRecord,this\.seasonYear,seasonRookies\)/);
  assert.match(app, /careerChronicleProcessedYears\.includes\(year\)/);
  assert.match(app, /careerChronicleProcessedYears:\s*this\.careerChronicleProcessedYears/);
});

test('career chronicle persists through reloads and is reset for a new career', () => {
  assert.match(app, /careerChronicle:this\.careerChronicle/);
  assert.match(app, /parsed\.careerChronicle\)/);
  assert.match(app, /this\.careerChronicle = \[\]; this\.careerChronicleProcessedYears = \[\]/);
});

test('paddock chronicle is visible in Season & Finance and styled responsively', () => {
  assert.match(app, /<h2>Around the grid<\/h2>/);
  assert.match(app, /careerChronicle\.slice\(0,12\)/);
  assert.match(css, /\.career-chronicle-panel/);
  assert.match(css, /@media\(max-width:760px\).*?\.career-chronicle-list/s);
});
