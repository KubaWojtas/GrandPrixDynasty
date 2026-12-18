const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('driver comparison includes race seats, market drivers and academy talent', () => {
  assert.match(app, /driverComparisonOptions\(\): \{name:string;rating:number;team:string;potential:number;age:number;role:string\}\[\]/);
  assert.match(app, /for\(const asset of this\.fantasyDriverAssets\)/);
  assert.match(app, /for\(const driver of this\.careerDriverMarket\)/);
  assert.match(app, /for\(const junior of \[\.\.\.this\.academyRoster,\.\.\.this\.academyProspects\]\)/);
});

test('comparison exposes ten real driver attributes and head-to-head differences', () => {
  assert.match(app, /driverComparisonAttribute\(name:string,key:DriverAttributeKey\)/);
  assert.match(app, /driverComparisonDelta\(key:DriverAttributeKey\)/);
  assert.match(app, /driverComparisonStrengths\(name:string\)/);
  assert.match(app, /driverComparisonWeaknesses\(name:string\)/);
  assert.match(app, /class="drivers-compare-row" \*ngFor="let stat of driverAttributeDefinitions"/);
  for (const key of ['qualifying','racePace','consistency','racecraft','tyreManagement','wetWeather','starts','defending','feedback','composure']) assert.match(app, new RegExp(`key:'${key}'`));
});

test('potential visibility respects scouting state and development history is real', () => {
  assert.match(app, /driverComparisonPotentialLabel\(name:string\)/);
  assert.match(app, /Unknown · scouting required/);
  assert.match(app, /potentialLow\}–\$\{report\.potentialHigh\} \(scout estimate\)/);
  assert.match(app, /driverComparisonDevelopment\(name:string\)/);
  assert.match(app, /profile\.history\.slice\(0,5\)/);
});

test('comparison selections persist with career saves', () => {
  assert.match(app, /selectedComparisonDriverA:this\.selectedComparisonDriverA/);
  assert.match(app, /selectedComparisonDriverB:this\.selectedComparisonDriverB/);
  assert.match(app, /parsed\.selectedComparisonDriverA/);
  assert.match(app, /parsed\.selectedComparisonDriverB/);
});

test('comparison layout is responsive and distinguishes both drivers', () => {
  assert.match(css, /\.driver-comparison-pickers/);
  assert.match(css, /\.comparison-bar-a/);
  assert.match(css, /\.comparison-bar-b/);
  assert.match(css, /@media\(max-width:700px\).*?\.driver-comparison-summary/s);
});
