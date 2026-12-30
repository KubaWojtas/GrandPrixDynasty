const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('rival development focus is selected by current weaknesses and team philosophy', () => {
  assert.match(app, /chooseRivalDevelopmentFocus\(teamName:string, philosophy:string, profile:RivalTeamProfile, year:number, priorPosition:number, seed:number\): UpgradeKey/);
  assert.match(app, /for\(const category of categories\) scores\[category\]=2\+Math\.max\(-1,Math\.min\(1,\(own\.reliability-own\[category\]\)\*0\.1\)\)/);
  assert.match(app, /philosophy==='Reliability-first operation'\) scores\.reliability\+=1\.6/);
  assert.match(app, /philosophy==='Aggressive developer'\)\{scores\.aero\+=1\.1;scores\.engine\+=0\.6;scores\.chassis\+=0\.4;\}/);
  assert.match(app, /philosophy==='Regulation specialist'&&changes\) scores\[this\.currentRegulation\.category\]\+=1\.25/);
});

test('rival focus responds to current and upcoming regulation changes', () => {
  assert.match(app, /if\(changes&&this\.currentRegulation\.year===year\) scores\[this\.currentRegulation\.category\]\+=1\.4/);
  assert.match(app, /else if\(changes&&this\.currentRegulation\.year===year\+1\) scores\[this\.currentRegulation\.category\]\+=0\.65/);
  assert.match(app, /if\(priorPosition>=7\)\{const weakest=categories\.slice\(\)\.sort/);
});

test('rival investment reacts to available budget and championship position', () => {
  const design = require('./helpers/load-ts.cjs').loadTs('src/app/domain/car-design.ts');
  assert.ok(design.rivalDevelopmentIncome(1) > design.rivalDevelopmentIncome(6) && design.rivalDevelopmentIncome(6) > design.rivalDevelopmentIncome(11));
  const parts = require('./helpers/load-ts.cjs').loadTs('src/app/domain/car-parts.ts');
  const appetite = { engine: 1, aero: 1, chassis: 1, reliability: 1 };
  const plan = budget => parts.planParts({ budget, costCap: design.COST_CAP, appetite, overweight: 4, risk: () => 'normal' });
  assert.ok(plan(30_000_000).steps.length > plan(15_000_000).steps.length);
  assert.deepEqual(plan(1_000_000), { steps: [], cost: 0 });
});

test('season rollover applies the strategic focus and records a contextual decision', () => {
  assert.match(app, /const focus:UpgradeKey=this\.chooseRivalDevelopmentFocus\(team\.name,philosophy,profile,year,priorPosition,seed\)/);
  assert.match(app, /const spent=this\.planRivalSeason\(team\.name,profile,year,focus,philosophy\)/);
  assert.match(app, /cost cap, with \$\{label\} as its priority/);
  assert.match(app, /profile\.lastDecision=decision/);
});
