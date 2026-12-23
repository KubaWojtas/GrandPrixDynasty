const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Presents a four-season regulation cycle with clear certainty labels', () => {
  assert.match(app, /get regulationCycleForecast\(\)/);
  assert.match(app, /status:\(index===0\?'current':index===1\?'announced':'projected'\)/);
  assert.match(app, /The next four seasons/);
  assert.match(app, /'current'|'announced'|'projected'/);
});

test('regulation forecasts distinguish current, announced and projected rules', () => {
  assert.match(app, /const projectedA=this\.generateRegulation\(this\.seasonYear\+2,upcoming\.title\)/);
  assert.match(app, /const projectedB=this\.generateRegulation\(this\.seasonYear\+3,projectedA\.title\)/);
  assert.match(app, /status:\(index===0\?'current':index===1\?'announced':'projected'\)/);
});

test('recent rebuilding plans build persistent facilities expertise for lower adaptation costs', () => {
  assert.match(app, /recentTechnicalPlanCount\('facilities'\)/);
  assert.match(app, /facilitiesExpertise\*0\.06/);
  assert.match(app, /get regulationAdaptationCost\(\)/);
});

test('reliability and performance philosophies help matching regulation disciplines', () => {
  assert.match(app, /this\.currentRegulation\.category==='reliability'\?this\.recentTechnicalPlanCount\('reliability'\)/);
  assert.match(app, /this\.recentTechnicalPlanCount\('performance'\)/);
  assert.match(app, /performanceExpertise\*0\.025/);
});

test('adaptation affordability and finance ledger use the adjusted cost', () => {
  assert.match(app, /this\.careerBudget >= this\.regulationAdaptationCost/);
  assert.match(app, /const cost=this\.regulationAdaptationCost/);
  assert.match(app, /Technical adaptation completed:/);
});

test('regulation cycle and technical legacy are visible in responsive UI', () => {
  assert.match(app, /\{\{ regulationExpertiseSummary \}\}/);
  assert.match(app, /regulationExpertiseSummary/);
  assert.match(css, /Multi-season technical regulation cycle/);
  assert.match(css, /\.regulation-cycle-track\s*\{[^}]*repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(css, /@media \(max-width: 560px\)/);
});
