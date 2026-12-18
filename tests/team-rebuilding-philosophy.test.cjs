const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes four distinct rebuilding philosophies in Career HQ', () => {
  for (const label of ['Facilities & simulation', 'Young driver pathway', 'Reliability first', 'Immediate performance']) assert.ok(app.includes(label));
  assert.match(app, /<h2>Your plan for the season<\/h2>/);
});

test('rebuilding philosophy can only be selected once per season between race weekends', () => {
  assert.match(app, /get canChooseCareerRebuildPhilosophy\(\): boolean \{ return this\.canManageTeamOrders && this\.careerRebuildPhilosophyYear !== this\.seasonYear; \}/);
  assert.match(app, /careerRebuildPhilosophyYear=this\.seasonYear/);
});

test('each philosophy has an explicit budget commitment recorded in finance', () => {
  assert.match(app, /facilities:2_500_000,academy:1_200_000,reliability:2_000_000,performance:3_000_000/);
  assert.match(app, /recordFinance\(`Season \$\{this\.seasonYear\} rebuilding philosophy/);
});

test('facility philosophy improves R&D duration and quality', () => {
  assert.match(app, /weeksSaved = \(this\.careerRebuildPhilosophyYear === this\.seasonYear && this\.careerRebuildPhilosophy === 'facilities' \? 1 : 0\)/);
  assert.match(app, /philosophyQualityBonus/);
});

test('academy, reliability and performance plans affect live career systems', () => {
  assert.match(app, /this\.driverMorale=Object\.fromEntries/);
  assert.match(app, /state\.engineWearPercent=Math\.max\(0,state\.engineWearPercent-8\)/);
  assert.match(app, /this\.careerTeamIdentity\.pressure=Math\.min\(100,this\.careerTeamIdentity\.pressure\+5\)/);
  assert.match(app, /this\.careerUpgrades\[key\]\+\+/);
});

test('strategy history and current plan are saved and safely restored', () => {
  assert.match(app, /careerRebuildPlanHistory:this\.careerRebuildPlanHistory/);
  assert.match(app, /this\.careerRebuildPlanHistory=Array\.isArray\(parsed\.careerRebuildPlanHistory\)/);
  assert.match(app, /careerRebuildPlanHistory=\[\]/);
});

test('new employer receives a fresh rebuilding mandate and styles are responsive', () => {
  assert.match(app, /New employer, new strategic mandate/);
  assert.match(css, /Team rebuilding philosophy/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
});
