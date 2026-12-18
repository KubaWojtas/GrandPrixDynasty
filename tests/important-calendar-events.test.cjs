const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const ts=require('./helpers/component-source.cjs').readComponent(path.join(root,'src/app/app.component.ts'));
const html=fs.readFileSync(path.join(root,'src/app/app.component.html'),'utf8');
const css=fs.readFileSync(path.join(root,'src/styles.css'),'utf8');

test('Career HQ calendar exposes important milestones as a separate section',()=>{
  assert.match(html,/homeDates\(\)/);
  assert.match(ts,/homeDates\(.*\) \{ return stable\(this, .home-dates., this\.importantCalendarEvents/);
});

test('important events include R&D delivery estimates and installed upgrades',()=>{
  assert.match(ts,/get importantCalendarEvents/);
  assert.match(ts,/R&D delivery/);
  assert.match(ts,/upgrade installed/);
  assert.match(ts,/project\.workdays/);
  assert.match(ts,/this\.developmentReports\.slice\(0,3\)/);
});

test('important events include player driver contracts and manager contract expiry',()=>{
  assert.match(ts,/contract expires/);
  assert.match(ts,/Your management contract ends/);
  assert.match(ts,/this\.managerContractEndYear/);
});

test('important dates are chronological, bounded and display a countdown',()=>{
  assert.match(ts,/events\.sort\(\(a,b\)=>a\.dateIso\.localeCompare\(b\.dateIso\)/);
  assert.match(ts,/\.slice\(0,10\)/);
  assert.match(html,/event\.daysAway/);
  assert.match(css,/important-calendar-list/);
});

test('Documents facility timing honestly and adds no mail dependency',()=>{
  const getterStart=ts.indexOf('get importantCalendarEvents');const getter=ts.slice(getterStart,ts.indexOf('\n  }\n',getterStart));
  assert.doesNotMatch(getter,/addCareerMail/);
});
