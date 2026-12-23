const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const component = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const template = appTemplate();

test('reserve race-seat assessment uses actual practice benchmarks and performance readiness', () => {
  const method = component.match(/reserveRaceSeatAssessment\(junior: AcademyDriver\)[\s\S]*?\n  canPromoteReserveToRaceSeat/);
  assert.ok(method);
  assert.match(method[0], /reservePerformanceReport\(junior\)/);
  assert.match(method[0], /practiceSessions>=2/);
  assert.match(method[0], /report\.readiness>=65/);
  assert.match(method[0], /junior\.age>=18/);
  assert.match(method[0], /junior\.rating>=65/);
});

test('reserve promotion also respects normal race-seat and management constraints', () => {
  assert.match(component, /canPromoteReserveToRaceSeat\(junior: AcademyDriver, seat:number\):boolean \{[\s\S]*?this\.canPromoteAcademy\(junior,seat\)/);
});

test('reserve promotion reuses established F1 contract and outgoing driver succession flow', () => {
  const method = component.match(/promoteReserveToRaceSeat\(junior: AcademyDriver, seat:number\):void \{[\s\S]*?\n  canPromoteAcademy/);
  assert.ok(method);
  assert.match(method[0], /this\.promoteAcademyDriver\(junior,seat\)/);
  assert.match(method[0], /Friday practice benchmark/);
  assert.match(method[0], /addCareerChronicle/);
});

test('academy card presents a reserve-specific promotion action and assessment feedback', () => {
  assert.match(template, /promoteReserveToRaceSeat\(junior, selectedAcademySeat\)/);
  assert.match(template, /promoteReserveToRaceSeat\(junior, selectedAcademySeat\)/);
  assert.match(template, /reserveRaceSeatAssessment\(junior\)\.reason/);
  assert.match(template, /of 2 practice runs/);
});
