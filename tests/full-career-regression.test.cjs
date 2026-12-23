'use strict';
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + require('./helpers/component-source.cjs').readSaveLoad() + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const careerLab = fs.readFileSync(path.join(root, 'scripts/full-career-simulation-lab.cjs'), 'utf8');
const balanceLab = fs.readFileSync(path.join(root, 'scripts/multi-season-balance-lab.cjs'), 'utf8');

function methodBody(name) {
  const start = app.indexOf(name);
  assert.notEqual(start, -1, `Missing method or contract: ${name}`);
  const next = app.indexOf('\n  ', start + name.length);
  return app.slice(start, next === -1 ? undefined : next);
}

test('season archive is idempotent by year and ordered chronologically', () => {
  assert.match(app, /this\.careerSeasonHistory = \[\.\.\.this\.careerSeasonHistory\.filter\(season => season\.year !== this\.seasonYear\), seasonRecord\]\.sort\(\(a,b\) => a\.year-b\.year\)/);
});

test('season completion runs the connected offseason systems', () => {
  const finish = app.indexOf('this.careerSeasonHistory = [...this.careerSeasonHistory.filter(season => season.year !== this.seasonYear), seasonRecord]');
  assert.notEqual(finish, -1, 'Season archive write should exist');
  const flow = app.slice(finish, finish + 16000);
  for (const contract of ['processDriverCareerYear()', 'processAiDriverMarket()', 'createOffseasonChronicle(', 'save()']) {
    assert.ok(flow.includes(contract), `Season-end flow should include ${contract}`);
  }
});

test('driver career progression and AI market hooks remain present', () => {
  assert.match(app, /processDriverCareerYear\(\): void/);
  assert.match(app, /processAiDriverMarket\(\): void/);
  assert.match(app, /generateSeasonRookies\(year:number\): CareerMarketDriver\[\]/);
  assert.match(app, /developRivalsForNewSeason\(year: number\): void/);
});

test('race simulation guards and full-season entry point remain wired', () => {
  assert.match(app, /simulateRace\(fastForward = false\)/);
  assert.match(app, /simulateFullSeason\(\): void/);
  assert.match(app, /if \(this\.liveRaceActive\)/);
  assert.match(app, /this\.completedRaces/);
});

test('save format remains compatible and rejects unsupported future versions', () => {
  assert.match(app, /schemaVersion:4/);
  assert.match(app, /saveFormatVersion:5/);
  assert.match(app, /parsed\.saveFormatVersion > SAVE_FORMAT_VERSION/);
  assert.match(app, /export function isValidCareerSaveText\(raw: string\): boolean/);
});

test('save recovery and import/export protections remain wired', () => {
  for (const contract of [
    'f1-draft-race-v2-backup',
    'f1-draft-race-v2-previous-backup',
    'f1-draft-race-v2-corrupt',
    'exportCareerSave()',
    'triggerCareerSaveImport()',
    'importCareerSave($event)',
    'larger than 25 MB',
    'Save verification failed.',
  ]) assert.ok(app.includes(contract), `Missing save protection: ${contract}`);
});

test('ownership, finances and board state persist across reloads', () => {
  for (const key of [
    'careerBudget:this.careerBudget',
    'careerTransactions:this.careerTransactions',
    'careerSeasonHistory:this.careerSeasonHistory',
    'investorOwnershipModel:this.investorOwnershipModel',
    'investorMandate:this.investorMandate',
    'ownershipSaleStatus:this.ownershipSaleStatus',
    'boardGovernanceStatus:this.boardGovernanceStatus',
    'managerEmployerHistory:this.managerEmployerHistory',
  ]) assert.ok(app.includes(key), `Expected persisted career system: ${key}`);
});

test('deterministic career stress labs cover long-run simulation and balance', () => {
  assert.match(careerLab, /Array\.from\(\{length:40\}/);
  assert.match(careerLab, /year<2037/);
  assert.match(careerLab, /round<=24/);
  assert.match(balanceLab, /Array\.from\(\{ length: 100 \}/);
  assert.match(balanceLab, /playGrid/);
  assert.match(fs.readFileSync(path.join(root, 'scripts/grid-seasons.cjs'), 'utf8'), /seasons = 10/);
});

test('career regression command is available to developers', () => {
  assert.equal(pkg.scripts['test:career'], 'node scripts/full-career-simulation-lab.cjs && node scripts/multi-season-balance-lab.cjs && node scripts/economy-development-balance-lab.cjs');
});
