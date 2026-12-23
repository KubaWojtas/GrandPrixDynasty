const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate() + '\n' + fs.readdirSync(path.join(root, 'src/app/dock')).map(name => fs.readFileSync(path.join(root, 'src/app/dock', name), 'utf8')).join('\n'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('staff management is integrated into Team without adding a fifth HQ tab', () => {
  assert.match(app, /class="staff-page staff-management-panel" \*ngIf="careerHqTab === 'staff'"/);
  assert.match(app, /careerHqTab: 'overview' \| 'teamOverview' \| 'team' \| 'development' \| 'seasonFinance'/);
  assert.doesNotMatch(app, /<nav class="career-hq-tabs"/);
});

test('the three staff roles have distinct, connected gameplay effects', () => {
  assert.match(app, /type StaffRole = 'technicalDirector'\|'raceEngineer'\|'sportingDirector'/);
  assert.match(app, /this\.staffEffectiveRating\('raceEngineer'\)/);
  assert.match(app, /staffQuality = 1 \+ \(project\.qualityEstimate - 1\)/);
  assert.match(app, /operatingCost = finance\.operatingCostPerRace\(sportingRating\)/);
});

test('hiring and replacement are budget-guarded and create finance ledger entries', () => {
  assert.match(app, /canHireStaff\(candidate: TeamStaffOffer, signingBonus=this\.staffHiringCost\(candidate\)\): boolean/);
  assert.match(app, /this\.recordFinance\(`Staff signing bonus · \$\{candidate\.name\}`/);
  assert.match(app, /this\.recordFinance\(`Staff exit fee · \$\{previous\.name\}`/);
  assert.match(app, /Staff changes close once a race weekend starts/);
});

test('staff salaries, renewals and contract state persist across race and season transitions', () => {
  assert.match(app, /settleStaffContracts\(round:number\)/);
  assert.match(app, /this\.settleStaffContracts\(completed\.round\)/);
  assert.match(app, /this\.recordFinance\(`Staff contract renewal · \$\{staff\.name\}`/);
  assert.match(app, /staffRoster:this\.staffRoster, staffOffers:this\.staffOffers, staffSequence:this\.staffSequence, staffNews:this\.staffNews/);
  assert.match(app, /parsed\?\.staffRoster/);
  assert.match(app, /this\.refreshStaffOffers\(\); this\.save\(\); this\.toast = `Career continued into/);
});

test('staff panel is responsive and preserves the existing navigation dock', () => {
  assert.match(styles, /\.staff-management-panel/);
  assert.match(styles, /\.staff-candidate-grid/);
  assert.match(app, /aria-label="Main navigation"/);
  assert.match(app, /dock-label">Home/);
});
