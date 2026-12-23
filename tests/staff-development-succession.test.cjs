const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
test('Persists staff progression fields with backwards-compatible defaults', () => {
  assert.match(app, /experienceYears\?:number; developmentPoints\?:number; trainingYear\?:number; specialism\?:string/);
  assert.match(app, /experienceYears:Math\.max\(0,Math\.min\(40,Math\.floor\(Number\(staff\.experienceYears\)\|\|0\)\)\)/);
  assert.match(app, /schemaVersion:4/);
});
test('Offers a budgeted once-per-season development programme', () => {
  assert.match(app, /canTrainStaff\(role: StaffRole\)/);
  assert.match(app, /staff\.trainingYear!==this\.seasonYear/);
  assert.match(app, /Professional development · \$\{staff\.name\}/);
  assert.match(app, /staff\.developmentPoints>=2/);
  assert.match(app, /Train, /);
});
test('Exposes experience and succession readiness in staff UI', () => {
  assert.match(app, /a successor would be \{\{ staffSuccessionReadiness\(role\.key\) \}\}% ready/);
  assert.match(app, /\{\{ person\.experienceYears \|\| 0 \}\} season/);
  assert.match(app, /Yearly review/);
});
test('Documents development and adds responsive styling', () => {
  assert.match(css, /Staff development and succession readiness/);
});
