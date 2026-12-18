const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8') + '\n' + [...fs.readdirSync(path.join(root, 'src/app/dock')).filter(name => name.endsWith('.ts')).map(name => fs.readFileSync(path.join(root, 'src/app/dock', name), 'utf8'))].join('\n'));
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('youth academy is integrated into the existing Team HQ tab', () => {
  assert.match(app, /<ng-container \*ngIf="activeTab === 'market'">[^]*?marketTab === 'academy'[^]*?<section class="ui-card youth-academy-panel"/);
  assert.match(app, /careerHqTab: 'overview' \| 'teamOverview' \| 'team' \| 'development' \| 'seasonFinance'/);
  assert.match(app, /Driver market/);
});

test('scouting generates three bounded prospects and charges the finance ledger', () => {
  assert.match(app, /scoutAcademyProspects\(\): void/);
  assert.match(app, /this\.recordFinance\('Youth academy scouting report',250_000,'expense'\)/);
  assert.match(app, /for \(let i=0;i<3;i\+\+\)/);
  assert.match(app, /potential = pick\(7,67,94\)/);
});

test('recruitment and training have budget, capacity and potential guards', () => {
  assert.match(app, /academyRoster\.length < 5/);
  assert.match(app, /academyRecruitmentCost\(prospect: AcademyProspect\)/);
  assert.match(app, /junior\.rating < junior\.potential/);
  assert.match(app, /this\.recordFinance\(`Academy training · \$\{junior\.name\}`,150_000,'expense'\)/);
  assert.match(app, /trainingProgress >= 3/);
});

test('promotion replaces a real race seat and releases the outgoing driver to the market', () => {
  assert.match(app, /promoteAcademyDriver\(junior: AcademyDriver, seat: number\)/);
  assert.match(app, /this\.fantasyRoster\[rosterIndex\] = \{\.\.\.this\.fantasyRoster\[rosterIndex\],name:junior\.name/);
  assert.match(app, /currentTeam:'Free Agent'/);
  assert.match(app, /this\.driverContracts\[junior\.name\]/);
});

test('academy progress and save/load data persist across races and seasons', () => {
  assert.match(app, /this\.progressAcademyAfterRace\(completed\.round\)/);
  assert.match(app, /academyProspects:this\.academyProspects, academyRoster:this\.academyRoster/);
  assert.match(app, /parsed\?\.academyRoster/);
  assert.match(app, /sanitizeAcademyProspect/);
});

test('academy uses responsive styles and keeps the existing navigation unchanged', () => {
  assert.match(styles, /\.youth-academy-panel/);
  assert.match(styles, /@media\(max-width:680px\)\{\.academy-summary-strip/);
  assert.match(app, /aria-label="Main navigation"/);
  assert.match(app, /dock-label">Home/);
});
