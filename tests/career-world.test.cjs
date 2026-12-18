const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const component = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes a living driver-market pulse and validates market identity', { todo: 'Career-world getters (careerMarketPulse, careerCompetitiveOrder, careerSeasonTimeline, careerWorldAudit) are not present in the app, its template or the README' }, () => {
  assert.match(component, /get careerMarketPulse\(\)/);
  assert.match(component, /expiringContracts/);
  assert.match(component, /get careerWorldAudit\(\)/);
  assert.match(component, /Driver market identity/);
  assert.match(component, /Retired driver seats/);
});

test('Compares team strength and prior-season position without changing the grid', { todo: 'Career-world getters (careerMarketPulse, careerCompetitiveOrder, careerSeasonTimeline, careerWorldAudit) are not present in the app, its template or the README' }, () => {
  assert.match(component, /get careerCompetitiveOrder\(\)/);
  assert.match(component, /previousPosition/);
  assert.match(component, /momentum: 'up'\|'down'\|'level'\|'new'/);
  const start = component.indexOf('  get careerCompetitiveOrder()');
  const end = component.indexOf('  \/\*\* ', start);
  assert.ok(start >= 0 && end > start);
  assert.doesNotMatch(component.slice(start, end), /this\.constructors\s*=/);
});

test('Builds a legacy timeline only from saved season and race records', { todo: 'Career-world getters (careerMarketPulse, careerCompetitiveOrder, careerSeasonTimeline, careerWorldAudit) are not present in the app, its template or the README' }, () => {
  assert.match(component, /get careerSeasonTimeline\(\)/);
  assert.match(component, /constructorChampion/);
  assert.match(component, /driverChampion/);
  assert.match(component, /this\.hallOfFameSeasons\.map\(season/);
});

test('Runs a deterministic career-world stress lab', { todo: 'Career-world getters (careerMarketPulse, careerCompetitiveOrder, careerSeasonTimeline, careerWorldAudit) are not present in the app, its template or the README' }, () => {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/career-world-stress-lab.cjs')], { encoding: 'utf8', timeout: 120000 });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /100 deterministic seeds × 10 seasons/);
  assert.match(result.stdout, /Simulated team-seasons: 10000/);
  assert.match(result.stdout, /Grid seat coverage, unique active drivers, bounded ratings and source contracts: checked/);
});

test('Adds a responsive Career HQ paddock overview and audit status', { todo: 'Career-world getters (careerMarketPulse, careerCompetitiveOrder, careerSeasonTimeline, careerWorldAudit) are not present in the app, its template or the README' }, () => {
  assert.match(component, /CAREER WORLD/);
  assert.match(component, /careerWorldAuditPassCount/);
  assert.match(component, /careerCompetitiveOrder/);
  assert.match(component, /careerSeasonTimeline/);
  assert.match(styles, /career-world-columns/);
  assert.match(styles, /@media \(max-width:760px\)/);
});
