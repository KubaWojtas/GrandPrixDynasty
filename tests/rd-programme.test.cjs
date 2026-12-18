const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('R&D programme supports three concurrent projects and one active project per discipline', () => {
  assert.match(app, /developmentProjects: DevelopmentProject\[\] = \[\]/);
  assert.match(app, /this\.developmentProjects\.length < 3/);
  assert.match(app, /this\.developmentProjects\.some\(project => project\.category === item\.category\)/);
  assert.match(app, /this\.developmentProjects\.length >= 3\) return 'All groups busy'/);
});

test('projects progress with calendar time', () => {
  assert.match(app, /advanceDevelopmentProjects\(completedRound: number, eligibleIds\?:Set<string>\)/);
  assert.match(app, /this\.advanceDevelopmentProjects\(this\.nextRound,eligible\)/);
  assert.match(app, /project\.progress = Math\.min\(project\.duration, project\.progress \+ 1\)/);
  assert.match(app, /this\.careerPackages\[project\.category\] = item\.id/);
});

test('optional paid validation narrows moderate outcome uncertainty', () => {
  assert.match(app, /validateDevelopmentProject\(project: DevelopmentProject\)/);
  assert.match(app, /350_000/);
  assert.match(app, /active\.qualityEstimate = 1 \+ \(active\.qualityEstimate - 1\) \* 0\.35/);
  assert.match(app, /tested:project\.tested/);
});

test('completed project quality affects package pace and reliability, with reports persisted', () => {
  assert.match(app, /careerPackageQuality: Record<UpgradeKey,number>/);
  assert.match(app, /\(this\.careerPackageQuality\[key\] \?\? 1\)/);
  assert.match(app, /developmentReports:this\.developmentReports/);
  assert.match(app, /developmentProjects:this\.developmentProjects/);
  assert.match(app, /careerPackageQuality:this\.careerPackageQuality/);
  assert.match(app, /packageQualityAtFinish: \{\.\.\.this\.careerPackageQuality\}/);
});

test('Career HQ exposes project progress, optional validation and recent development reports', () => {
  assert.match(app, /Development programme/i);
  assert.match(app, /Extra tests, €350k/);
  assert.match(app, /Recently fitted/);
  assert.match(css, /\.rd-projects-panel/);
  assert.match(css, /\.rd-progress-track/);
});
