const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const ts=require('./helpers/component-source.cjs').readComponent(path.join(root,'src/app/app.component.ts'));
const models=fs.readFileSync(path.join(root,'src/app/app.models.ts'),'utf8');

test('calendar days process daily R&D work and weekly delivery progress',()=>{
  assert.match(ts,/this\.processCareerCalendarDay\(date\)/);
  assert.match(ts,/project\.workdays=Math\.max\(0,Math\.floor\(project\.workdays\|\|0\)\)\+1/);
  assert.match(ts,/date\.getUTCDay\(\)===0/);
  assert.match(ts,/this\.advanceDevelopmentProjects\(this\.nextRound,eligible\)/);
  assert.match(models,/workdays\?: number/);
});

test('R&D no longer receives duplicate free progress on race completion',()=>{
  const settle=ts.slice(ts.indexOf('this.updateScoutingFromRace(completed)'),ts.indexOf('this.addCareerMail(\'race\''));
  assert.doesNotMatch(settle,/advanceDevelopmentProjects/);
});

test('weekly paddock news is date-seeded, bounded and labels rumours as unconfirmed',()=>{
  assert.match(ts,/processWeeklyPaddockNews\(date:Date\)/);
  assert.match(ts,/this\.hash\(`\$\{this\.careerSaveId\}\|\$\{this\.careerCalendarDateIso\}\|weekly-paddock`\)/);
  assert.match(ts,/no formal approach is confirmed|no contract change has been confirmed/i);
  assert.match(ts,/this\.careerCalendarNews=this\.careerCalendarNews\.slice\(0,30\)/);
});
