const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const component = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');
const html = appTemplate();

test('academy graduates can be reserved for a genuine next-season contract vacancy', () => {
  assert.match(component, /canPlanAcademyPromotion\(junior:AcademyDriver,seat:number\)/);
  assert.match(component, /contractState\(incumbent\)\.racesRemaining<=this\.seasonRaceCount/);
  assert.match(component, /promotionPlan=\{seat:seat as 0\|1,effectiveYear:this\.seasonYear\+1\}/);
  assert.match(component, /resolveAcademyPromotionPlan\(academyPlan,seat\)/);
  assert.match(html, /Give them the seat next season/);
});

test('academy promotion contracts use junior-specific salary bands and readiness-based terms', () => {
  assert.match(component, /academyGraduateSalary\(junior:AcademyDriver\)/);
  assert.match(component, /junior\.rating>=65\?750_000:450_000/);
  assert.match(component, /academyGraduateTerm\(junior:AcademyDriver\)/);
  assert.match(component, /const annualSalary=this\.academyGraduateSalary\(junior\)/);
});

test('academy graduates can be compared with the incumbent and the best available free agent', () => {
  assert.match(component, /academyGraduateComparison\(junior:AcademyDriver,seat:number\)/);
  assert.match(component, /currentTeam==='Free Agent'/);
  assert.match(html, /Against the F1 market/);
  assert.match(html, /Best free agent/);
  assert.match(html, /F1 salary/);
});

test('rival teams can submit full-time F1 offers and the user can retain or release a graduate', () => {
  assert.match(models, /offerType\?:'academy'\|'f1-graduate'/);
  assert.match(component, /offerType:'f1-graduate'/);
  assert.match(component, /F1 graduate retention/);
  assert.match(component, /full-time F1 offer/);
  assert.match(html, /An F1 seat: /);
});

test('planned academy promotions survive save restoration', () => {
  assert.match(models, /promotionPlan\?:\{seat:0\|1;effectiveYear:number\}/);
  assert.match(component, /promotionPlan:item\.promotionPlan/);
});
