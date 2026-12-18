const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8') + '\n' + [...fs.readdirSync(path.join(root, 'src/app/dock')).filter(name => name.endsWith('.ts')).map(name => fs.readFileSync(path.join(root, 'src/app/dock', name), 'utf8'))].join('\n'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('staff candidates can receive a paid scouting report with hidden potential range', () => {
  assert.match(app, /type StaffScoutingReport =/);
  assert.match(app, /commissionStaffScoutReport\(candidate: TeamStaffOffer\)/);
  assert.match(app, /potentialLow/);
  assert.match(app, /potentialHigh/);
  assert.match(app, /personalityFit/);
  assert.match(app, /staffScoutSpecialism\(candidate: TeamStaffOffer\)/);
  assert.match(app, /recordFinance\(`Staff scouting report · \$\{candidate\.name\}`/);
});

test('staff scouting is gated by race-window, budget and duplicate-report checks', () => {
  assert.match(app, /canCommissionStaffScoutReport\(candidate: TeamStaffOffer\): boolean/);
  assert.match(app, /this\.canManageTeamOrders && !this\.seasonComplete && !this\.staffScoutingReports\[candidate\.id\] && this\.staffOffers\.some/);
  assert.match(app, /Report, €75k/);
});

test('scouting reports persist and are restored safely', () => {
  assert.match(app, /staffScoutingReports:this\.staffScoutingReports/);
  assert.match(app, /this\.staffScoutingReports=\{\}; if\(parsed\?\.staffScoutingReports/);
  assert.match(app, /this\.staffScoutingReports = \{\}; this\.refreshStaffOffers\(\)/);
});

test('dock retains icon wrappers, active navigation motion, and compact labels', () => {
  assert.match(app, /class="dock-icon-wrap"/);
  assert.match(app, /class="dock-label">Search</);
  assert.match(css, /\.dock-item \.dock-subicon/);
  assert.match(css, /\.dock-item\.active \.dock-icon/);
  assert.match(css, /@keyframes f1-screen-enter/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
