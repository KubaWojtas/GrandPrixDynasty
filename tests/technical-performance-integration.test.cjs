const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('one shared managed-car rating calculation applies aero and chassis regulation efficiency', () => {
  assert.match(app, /managedTeamRating\(baseRating: number\): number/);
  assert.match(app, /this\.carWorkOf\(this\.selectedCareerConstructorName\), area => this\.regulationEfficiency\(area\)\)/);
  assert.match(app, /get effectiveConstructorRating\(\): number \{ return this\.managedTeamRating/);
});

test('one shared reliability calculation applies the active regulation and the fitted parts', () => {
  assert.match(app, /managedTeamReliability\(baseReliability: number\): number/);
  assert.match(app, /carWorkOf\(this\.selectedCareerConstructorName\)\.reliability \* this\.regulationEfficiency\('reliability'\)/);
  assert.match(app, /get effectiveReliability\(\): number \{ return this\.managedTeamReliability/);
});

test('qualifying and race simulation both use shared regulation-adjusted managed car values', () => {
  assert.equal((app.match(/isManagedTeam \? this\.managedTeamRating\(/g) || []).length, 2);
  assert.equal((app.match(/isManagedTeam \? this\.managedTeamReliability\(/g) || []).length, 2);
  assert.match(app, /this\.managedCarLapTimeGain/);
  assert.match(app, /this\.partsTyreWear\(/);
});

test('development impact UI shows seconds and reliability', () => {
  assert.match(app, /partCards\(\)/);
  assert.match(require('node:fs').readFileSync('src/app/pit-wall/pit-wall-panels.component.html', 'utf8'), /effectiveReliability \| number/);
});
