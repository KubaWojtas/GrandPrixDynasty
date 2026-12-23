const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');
test('academy driver model persists loan agreements and history', () => {
  assert.match(models, /export type AcademyLoan/);
  assert.match(models, /loan\?:AcademyLoan/);
  assert.match(models, /loanHistory\?:/);
  assert.match(ts, /loan:item\.loan&&typeof item\.loan\.team==='string'/);
});
test('loan placement has F2 and F3 options and costs', () => {
  assert.match(ts, /loanAcademyDriver\(junior:AcademyDriver,series:'F2'\|'F3'\)/);
  assert.match(ts, /recordFinance\(`Junior loan placement · \$\{junior\.name\}`/);
  assert.match(html, /F3 with \{\{ academyLoanOptions\(junior,'F3'\)\[0\] \}\}/);
  assert.match(html, /F2 with \{\{ academyLoanOptions\(junior,'F2'\)\[0\] \}\}/);
});
test('loan results influence experience, rating development and objectives', () => {
  assert.match(ts, /processAcademyLoanWeekend\(round:number\)/);
  assert.match(ts, /loan\.points\+=points/);
  assert.match(ts, /junior\.experience=\(junior\.experience\|\|0\)\+2/);
  assert.match(ts, /loan\.objective==='development'/);
});
test('loaned drivers cannot train or be promoted and can be recalled', () => {
  assert.match(ts, /!junior\.loan && this\.canScoutOrManageAcademy/);
  assert.match(ts, /recallAcademyLoan\(junior:AcademyDriver\)/);
  assert.match(html, /recallAcademyLoan\(junior\)/);
});
test('loan UI shows team, series, duration and performance summary', () => {
  assert.match(html, /On loan in \{\{ junior\.loan\.series \}\} with \{\{ junior\.loan\.team \}\}/);
  assert.match(html, /junior\.loan\.weekends/);
  assert.match(html, /junior\.loan\.podiums/);
});
