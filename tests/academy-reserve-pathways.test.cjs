const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('academy drivers support a persisted academy or reserve pathway role', () => {
  assert.match(app, /role\?:'academy'\|'reserve'/);
  assert.match(app, /role:item\.role === 'reserve' \? 'reserve' : 'academy'/);
  assert.match(app, /role:'academy'/);
});

test('reserve promotion has rating, capacity, budget and weekend guards', () => {
  assert.match(app, /get academyReserveCount\(\): number \{ return this\.academyRoster\.filter\(driver => driver\.role === 'reserve'\)\.length; \}/);
  assert.match(app, /canPromoteToReserve\(junior: AcademyDriver\): boolean \{[^}]*academyReserveCount < 2[^}]*junior\.rating >= 55[^}]*careerBudget >= 250_000/);
  assert.match(app, /recordFinance\(`Academy reserve promotion · \$\{junior\.name\}`,250_000,'expense'\)/);
  assert.match(app, /junior\.role = 'reserve'/);
});

test('reserve drivers gain accelerated progression and remain bounded by potential', () => {
  assert.match(app, /if \(junior\.role === 'reserve'\) junior\.trainingProgress\+\+/);
  assert.match(app, /improveAcademySkill\(junior: AcademyDriver\): void \{ if \(junior\.rating >= junior\.potential\) return/);
  assert.match(app, /Race in \{\{ seatSurname\(selectedAcademySeat\) \}\}'s seat/);
});

test('academy UI exposes reserve capacity and junior-to-reserve action', () => {
  assert.match(app, /\{\{ academyReserveCount \}\} of 2/);
  assert.match(app, /Make reserve, €250k/);
  assert.match(css, /\.academy-roster-actions\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
});

test('reserve state is saved in the existing academy roster save field', () => {
  assert.match(app, /academyProspects:this\.academyProspects, academyRoster:this\.academyRoster/);
  assert.match(app, /parsed\?\.academyRoster[^]*role:item\.role === 'reserve' \? 'reserve' : 'academy'/);
});
