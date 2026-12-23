const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');
test('academy career plans are persisted on junior model', () => {
  assert.match(models, /careerPlan\?:'develop'\|'fast-track'\|'hold'/);
  assert.match(ts, /careerPlanYear:Math\.max\(0,Math\.floor\(Number\(item\.careerPlanYear\)\|\|0\)\)/);
});
test('career plan decisions are season-limited and exclude loaned juniors', () => {
  assert.match(ts, /canSetAcademyCareerPlan\(junior:AcademyDriver\):boolean[\s\S]*?!junior\.loan[\s\S]*?junior\.careerPlanYear!==this\.seasonYear/);
});
test('fast-track and protected-year choices have different trade-offs', () => {
  assert.match(ts, /if\(plan==='fast-track'\)[\s\S]*?junior\.motivation=Math\.min/);
  assert.match(ts, /else if\(plan==='hold'\)[\s\S]*?junior\.confidence=Math\.min[\s\S]*?junior\.personality==='ambitious'/);
});
test('academy roster exposes all three career-plan decisions', () => {
  assert.match(html, /setAcademyCareerPlan\(junior,'develop'\)/);
  assert.match(html, /setAcademyCareerPlan\(junior,'fast-track'\)/);
  assert.match(html, /setAcademyCareerPlan\(junior,'hold'\)/);
});
test('career plan decisions create academy news and persist saves', () => {
  assert.match(ts, /junior\.careerPlan=plan;junior\.careerPlanYear=this\.seasonYear/);
  assert.match(ts, /this\.pushAcademyNews\(note\);this\.addCareerMail\('training','Academy director',`\$\{junior\.name\}: career plan agreed`,note\);this\.save\(\)/);
});
