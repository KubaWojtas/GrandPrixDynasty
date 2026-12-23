const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = appTemplate();
const css = fs.readFileSync('src/styles.css', 'utf8');
const calendar = fs.readFileSync('src/app/features/calendar.feature.ts', 'utf8');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');

test('the staff page shows only the open dispute, settled ones go to staff news', () => {
  assert.match(html, /<div class="staff-decision" \*ngIf="pendingDepartmentDispute as dispute">/);
  assert.match(html, /\*ngFor="let dispute of settledDepartmentDisputes"/);
  assert.doesNotMatch(html, /departmentDisputes\.slice\(0,3\)/);
  assert.match(ts, /get settledDepartmentDisputes\(\): DepartmentDispute\[\] \{ return this\.departmentDisputes\.filter\(item=>item\.resolved\)\.slice\(0,3\); \}/);
});

test('the hidden attribute always hides, whatever display a class sets', () => {
  assert.match(css, /^\[hidden\]\{display:none!important\}$/m);
});

test('departments disagree at most once every three weeks', () => {
  assert.match(calendar, /if\(lastDispute&&\(date\.getTime\(\)-Date\.parse\(`\$\{lastDispute\}T12:00:00Z`\)\)<21\*86400000\)return;/);
});
