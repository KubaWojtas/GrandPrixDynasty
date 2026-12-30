const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('technical regulations have a dedicated tab under Season without adding HQ tabs', () => {
  assert.match(app, /class="season regulations-page regulation-management-panel" \[hidden\]="careerHqTab !== 'regulations'"/);
  assert.doesNotMatch(app, /<nav class="career-hq-tabs"/);
  assert.match(app, /currentRegulation: TechnicalRegulation/);
  assert.match(app, /upcomingRegulation: TechnicalRegulation/);
});

test('a deterministic next-season regulation is announced in advance and activated at season rollover', () => {
  assert.match(app, /generateRegulation\(year:number, previousTitle\?:string\)/);
  assert.match(app, /this\.upcomingRegulation=this\.generateRegulation\(this\.seasonYear\+1\)/);
  assert.match(app, /this\.currentRegulation = \{\.\.\.this\.upcomingRegulation, adapted:!!this\.upcomingRegulation\.major \|\| isQuiet\(this\.upcomingRegulation\)\}/);
  assert.match(app, /this\.upcomingRegulation = this\.generateRegulation\(this\.seasonYear \+ 1\)/);
});

test('regulation penalties affect existing part performance in the race simulator', () => {
  assert.match(app, /carDesign\.areaStrength\(this\.carDesignOf\(teamName\), this\.carWorkOf\(teamName\), area, own/);
  assert.match(app, /managedTeamReliability\(baseReliability: number\).*this\.regulationEfficiency\('reliability'\)/);
  assert.match(app, /managedTeamRating\(baseRating: number\).*this\.regulationEfficiency\(area\)/);
  assert.match(app, /regulationEfficiency\(category:UpgradeKey\): number/);
});

test('paid design adaptation is guarded, restores most effectiveness and records the expense', () => {
  assert.match(app, /get canAdaptCurrentRegulation\(\): boolean/);
  assert.match(app, /adaptToCurrentRegulation\(\): void/);
  assert.match(app, /this\.recordCarSpending\(`Technical regulation adaptation · \$\{this\.currentRegulation\.title\}`/);
  assert.match(app, /this\.currentRegulation\.adapted=true/);
  assert.match(app, /if\(this\.currentRegulation\.adapted\)return Math\.min\(0\.995,0\.97\+this\.recentTechnicalPlanCount\('facilities'\)\*0\.005\)/);
});

test('regulation state is saved, migrated for older saves and included in season archives', () => {
  assert.match(app, /currentRegulation:this\.currentRegulation, upcomingRegulation:this\.upcomingRegulation/);
  assert.match(app, /sanitizeRegulation\(parsed\?\.currentRegulation\)/);
  assert.match(app, /regulationAtFinish: \{title:this\.currentRegulation\.title,category:this\.currentRegulation\.category,adapted:this\.currentRegulation\.adapted\}/);
});

test('regulation UI has responsive styling', () => {
  assert.match(styles, /\.regulation-management-panel/);
  assert.match(styles, /@media \(max-width: 720px\).*\.regulation-metrics/s);
});
