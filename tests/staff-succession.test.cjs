const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Models and persists internal staff protégés', () => {
  assert.match(app, /type StaffProtege = \{ id:string; name:string; role:StaffRole; rating:number; potential:number; experienceYears:number; developmentPoints:number; trainingYear\?:number; mentorName:string; .*since\?:number; \}/);
  assert.match(app, /staffProteges: StaffProtege\[\] = \[\]/);
  assert.match(app, /staffProteges:this\.staffProteges/);
  assert.match(app, /parsed\?\.staffProteges/);
  assert.match(app, /ensureStaffProteges\(onlyRole\?: StaffRole, leaver = ''\)/);
});

test('Protégés have training progression and potential-limited ratings', () => {
  assert.match(app, /canTrainStaffProtege\(protege: StaffProtege\)/);
  assert.match(app, /trainStaffProtege\(id: string\)/);
  assert.match(app, /protege\.rating=Math\.min\(protege\.potential,protege\.rating\+1\)/);
  assert.match(app, /staffProtegePotentialEstimate\(protege: StaffProtege\): string/);
});

test('Internal promotion fills vacancies and records its cost', () => {
  assert.match(app, /canPromoteStaffProtege\(protege: StaffProtege\)/);
  assert.match(app, /promoteStaffProtege\(id: string\)/);
  assert.match(app, /Internal promotion · \$\{protege\.name\}/);
  assert.match(app, /this\.staffRoster\[protege\.role\]/);
  assert.match(app, /staffRoster\[protege\.role\]=\{id:protege\.id/);
});

test('Staff succession UI supports internal/external comparison and responsive layout', () => {
  assert.match(app, /aria-label="Next in line"/);
  assert.match(app, /promoteStaffProtege\(protege\.id\)[^>]*>Promote</);
  assert.match(app, /Available specialists/);
  assert.match(css, /Internal staff succession pipeline/);
  assert.match(css, /\.staff-protege-grid/);
});
