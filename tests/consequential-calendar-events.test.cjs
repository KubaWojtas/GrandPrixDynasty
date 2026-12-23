const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('Schedules sponsor hospitality as a real agenda event', () => {
  assert.match(app, /kind:'travel'\|'engineering'\|'paddock'\|'sponsor'\|'qualifying'\|'race'/);
  assert.match(app, /const sponsorEventDue=this\.sponsorContracts\.length>0 && this\.nextRound%3===0/);
  assert.match(app, /Sponsor media & hospitality/);
  assert.match(app, /\*ngIf="day\.kind === 'sponsor'" \(click\)="runAgendaAction\('sponsor-event'\)"/);
});

test('Enforces event-specific calendar actions', () => {
  assert.match(app, /const requiredKind:Record<string,FiveDayAgendaItem\['kind'\]>/);
  assert.match(app, /Select the scheduled sponsor media event first/);
  assert.match(app, /Select the engineering day first/);
  assert.match(app, /Select the paddock relations event first/);
});

test('Settles missed sponsor appearances and unresolved high rivalry', () => {
  assert.match(app, /settleCalendarConsequences\(completed: Race\): void/);
  assert.match(app, /this\.driverRivalry=Math\.min\(100,this\.driverRivalry\+6\)/);
  assert.match(app, /this\.driverMorale\[name\]=Math\.max\(0,this\.driverMoraleValue\(name\)-2\)/);
  assert.match(app, /this\.sponsorReputation=Math\.max\(0,this\.sponsorReputation-5\)/);
  assert.match(app, /satisfaction:Math\.max\(0,\(deal\.satisfaction\?\?75\)-5\)/);
  assert.match(app, /this\.settleCalendarConsequences\(completed\)/);
  assert.match(app, /Unresolved teammate dispute/);
  assert.match(app, /Sponsor appearance missed/);
});

test('Engineering briefings can improve a live development project', () => {
  assert.match(app, /project\.qualityEstimate=Math\.min\(1\.1,project\.qualityEstimate\+0\.015\)/);
  assert.match(app, /this\.developmentProjects\.slice\(\)\.sort/);
});
