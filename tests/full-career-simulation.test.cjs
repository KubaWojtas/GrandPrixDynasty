const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const component = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Runs a deterministic ten-season career stress simulation', () => {
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/full-career-simulation-lab.cjs')], { encoding: 'utf8', timeout: 120000 });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /40 deterministic careers × 10 seasons × 24 race weekends/);
  assert.match(result.stdout, /Simulated race weekends: 9,600/);
  assert.match(result.stdout, /driver market, two-seat coverage, budgets, standings and career archives: checked/);
});

test('the harness is tied to real career simulation and lifecycle methods in the app', () => {
  assert.match(component, /simulateRace\(fastForward = false\)/);
  assert.match(component, /processDriverCareerYear\(\)/);
  assert.match(component, /processAiDriverMarket\(\)/);
  assert.match(component, /generateSeasonRookies\(year:number\)/);
  assert.match(component, /developRivalsForNewSeason\(year: number\)/);
  assert.match(component, /this\.careerSeasonHistory = \[\.\.\.this\.careerSeasonHistory\.filter\(season => season\.year !== this\.seasonYear\), seasonRecord\]/);
});
