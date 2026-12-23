const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Persists director rival offers and board demands', () => {
  assert.match(source, /rivalOffer:\{rivalTeam:string;annualSalary:number;offeredYear:number;status:'pending'\|'retained'\|'declined'\|'accepted'\}\|null/);
  assert.match(source, /boardDemand:'none'\|'repair'\|'replace'/);
  assert.match(source, /commercialExecutiveState:this\.commercialExecutiveState/);
  assert.match(source, /executive\.rivalOffer/);
  assert.match(source, /executive\.boardInterventionYear/);
});

test('Low director loyalty can trigger a rival-team job offer', () => {
  assert.match(source, /state\.loyalty<=28/);
  assert.match(source, /state\.rivalOffer=\{rivalTeam,annualSalary:/);
  assert.match(source, /A rival team, \$\{rivalTeam\}, has made/);
});

test('Director offer decisions support retention, refusal or departure', () => {
  assert.match(source, /respondCommercialDirectorOffer\(decision:'retain'\|'decline'\|'accept'\):void/);
  assert.match(source, /Commercial Director retention bonus/);
  assert.match(source, /offer\.status='declined'/);
  assert.match(source, /offer\.status='accepted'/);
  assert.match(source, /delete this\.commercialSpecialists\[role\]/);
});

test('Board intervention can require a relationship repair or leadership restructure', () => {
  assert.match(source, /state\.boardDemand=state\.loyalty<25\?'replace':'repair'/);
  assert.match(source, /resolveCommercialBoardDemand\(decision:'repair'\|'replace'\):void/);
  assert.match(source, /Executive relationship recovery/);
  assert.match(source, /this\.replaceCommercialDirector\(\)/);
});

test('Executive UI displays actionable rival offers and board interventions', () => {
  assert.match(source, /want your director/);
  assert.match(source, /Make them an offer to stay/);
  assert.match(source, /respondCommercialDirectorOffer\('accept'\)[^>]*>Let them go/);
  assert.match(source, /The board wants the relationship repaired/);
  assert.match(source, /Repair it, €100k/);
  assert.match(styles, /commercial-executive-alert/);
});
