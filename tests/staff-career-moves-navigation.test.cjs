const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds dedicated Drivers and Staff dock destinations', () => {
  assert.match(app, /activeTab === 'drivers'/);
  assert.match(app, /activeTab === 'staff'/);
  assert.match(app, /Driver management/);
  assert.match(app, /this\.staffHeadline\(\)/);
  assert.match(app, /activeTab: 'career'.*'drivers'.*'staff'/);
});

test('driver panels and staff management are split into focused workspaces', () => {
  assert.match(app, /<section class="drivers" \*ngIf="careerHqTab === 'drivers'/);
  assert.match(app, /<section class="ui-card youth-academy-panel"/);
  assert.match(app, /class="staff-page staff-management-panel" \*ngIf="careerHqTab === 'staff'"/);
});

test('staff outside interest has a saved response window and meaningful responses', () => {
  assert.match(app, /type StaffCareerMove/);
  assert.match(app, /evaluateStaffOutsideInterest\(round:number\)/);
  assert.match(app, /expireStaffCareerMoves\(round:number\)/);
  assert.match(app, /respondToStaffCareerMove\(id:string,choice:'match'\|'persuade'\|'release'\)/);
  assert.match(app, /staffCareerMoves:this\.staffCareerMoves/);
  assert.match(app, /staffCareerMoveHistory:this\.staffCareerMoveHistory/);
  assert.match(app, /Outside interest · \$\{staff\.name\}/);
});

test('expanded dock remains usable on narrow screens', () => {
  assert.match(css, /overflow-x:auto/);
  assert.match(css, /\.staff-move-card/);
});
