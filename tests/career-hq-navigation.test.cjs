const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate() + '\n' + [...fs.readdirSync(path.join(root, 'src/app/dock')).filter(name => name.endsWith('.ts')).map(name => fs.readFileSync(path.join(root, 'src/app/dock', name), 'utf8'))].join('\n'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Career HQ groups management into four focused tabs', () => {
  assert.match(app, /careerHqTab: 'overview' \| 'teamOverview' \| 'team' \| 'development' \| 'seasonFinance' \| 'finances' \| 'cashFlow' \| 'commitments' \| 'sponsors' \| 'transactions' \| 'reports' \| 'regulations' \| 'drivers' \| 'staff' \| 'contracts' = 'overview'/);
  assert.doesNotMatch(app, /<nav class="career-hq-tabs"/);
  assert.match(app, /class="dock-label">Home/);
  for (const tab of ['overview', 'team', 'development']) {
    assert.match(app, new RegExp(`careerHqTab === '${tab}'`));
  }
  assert.match(app, /class="dock-label">Team/);
  assert.match(app, /navigateDock\('season','careerHistory'\)/);
  assert.match(app, /class="car-page career-management-panel" \*ngIf="careerHqTab === 'development'/);
  assert.match(app, /class="money hq-finance-panel" \[hidden\]="careerHqTab !== 'finances'"/);
  assert.match(css, /\.career-management-panel\{grid-column:1\/\-1\}/);
});

test('Team & Drivers includes driver contracts and engine/gearbox maintenance actions', () => {
  assert.match(app, /careerHqTab !== 'team'.*?Driver contracts/s);
  assert.match(app, /class="panel hq-component-management" \[hidden\]="careerHqTab !== 'team' \|\| activeDockSection === 'car'"/);
  assert.match(app, /replaceEngine\(asset\)/);
  assert.match(app, /replaceGearbox\(asset\)/);
});

test('Finance tab contains budget metrics and a transaction ledger', () => {
  assert.match(app, /<h2>Your money<\/h2>/);
  assert.match(app, /<h2>Recent transactions<\/h2>/);
  assert.match(app, /careerTransactions/);
});

test('Season tab contains the calendar and archived seasons', () => {
  assert.match(app, /<h2>\{\{ seasonYear \}\} season<\/h2>/);
  assert.match(app, /<h2>Previous seasons<\/h2>/);
  assert.match(app, /careerHqTab !== 'seasonFinance'/);
});

test('Race entry is clearly presented as a weekend briefing', () => {
  assert.match(app, /Round \{\{ nextRound \}\} of \{\{ seasonRaceCount \}\} · \{\{ nextRace\.circuit \}\}/);
  assert.match(app, /Look at the track, the weather and the car before qualifying/);
});

test('Main navigation uses the seven-destination dock instead of the fixed left rail', () => {
  assert.match(app, /<nav class="icon-dock" \*ngIf="!weekendMode\(\)" aria-label="Main navigation"[^>]*>/, 'the dock hides during a race weekend');
  for (const label of ['Home', 'Team', 'Car', 'Finances', 'Season', 'Inbox', 'Search']) assert.match(app, new RegExp(`class="dock-label">${label}<`));
  for (const destination of ["navigateDock('team','drivers')", "navigateDock('team','staff')", "navigateDock('season','standings')", "navigateDock('season','analysis')"]) assert.ok(app.includes(destination));
  assert.match(css, /\.app-shell > \.icon-dock\s*\{\s*position:fixed/);
  assert.match(css, /@media\(max-width:600px\)\{\.app-shell > \.icon-dock/);
  assert.doesNotMatch(css, /\.app-shell > \.nav-item:nth-of-type\(1\) \{ top:18px;/);
});

test('Dismissing a completed race returns to Career HQ', () => {
  assert.match(app, /dismissRaceSummary\(\): void \{[^}]*this\.activeTab = 'career';[^}]*\}/);
  assert.match(app, /'Back to the game'/);
});
