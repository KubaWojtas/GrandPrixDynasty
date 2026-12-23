const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Stores executive loyalty and conflict state', () => {
  assert.match(source, /type CommercialExecutiveConflictLevel = 'none'\|'tension'\|'formal'/);
  assert.match(source, /commercialExecutiveState: CommercialExecutiveState =/);
  assert.match(source, /commercialExecutiveState:this\.commercialExecutiveState/);
  assert.match(source, /parsed\.commercialExecutiveState/);
});

test('Executive review connects commercial performance, director morale and board confidence', () => {
  assert.match(source, /reviewCommercialExecutiveRelationship\(\):void/);
  assert.match(source, /commercialPerformance<48\|\|morale<35\|\|profile\.trust<35/);
  assert.match(source, /this\.boardConfidence=Math\.max\(0,this\.boardConfidence-/);
  assert.match(source, /this\.boardConfidence=Math\.min\(100,this\.boardConfidence\+2\)/);
});

test('Executive conflict resolution offers director support, board support and mediation', () => {
  assert.match(source, /resolveCommercialExecutiveConflict\(decision:'support-director'\|'side-board'\|'mediate'\):void/);
  assert.match(source, /state\.loyalty=Math\.min\(100,state\.loyalty\+12\)/);
  assert.match(source, /state\.loyalty=Math\.max\(0,state\.loyalty-12\)/);
  assert.match(source, /Commercial executive conflict mediation · \$\{staff\.name\}/);
});

test('Executive review and intervention are season-limited and require management windows', () => {
  assert.match(source, /canReviewCommercialExecutiveRelationship\(\):boolean/);
  assert.match(source, /lastReviewYear!==this\.seasonYear/);
  assert.match(source, /canResolveCommercialExecutiveConflict\(\):boolean/);
  assert.match(source, /interventionYear!==this\.seasonYear/);
});

test('Executive conflict panel exposes loyalty, board confidence and resolution actions', () => {
  assert.match(source, /commercial-executive-panel/);
  assert.match(source, /Director loyalty/);
  assert.match(source, /Yearly executive review/);
  assert.match(source, /Back the director/);
  assert.match(source, /Side with the board/);
  assert.match(styles, /commercial-executive-panel/);
});
