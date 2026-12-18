const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');

test('Adds compatibility interactions between drivers and mentors', () => {
  assert.match(ts, /personalityCompatibility\(learner:string,mentor:string\)/);
  assert.match(ts, /'fickle\|perfectionist':-5/);
  assert.match(ts, /'pressure-sensitive\|resilient':8/);
  assert.match(ts, /driverMentorFit\(name:string\)/);
  assert.match(ts, /staffRoster\.raceEngineer/);
  assert.match(ts, /driverMentorBonus\(name:string\)/);
});

test('Mentoring chemistry influences driver potential realisation and development', () => {
  assert.match(ts, /const fit=this\.driverMentorFit\(name\)\.score/);
  assert.match(ts, /effectiveRisk=Math\.max\(0,\(hidden\.potentialRealisationRisk\?\?20\)-mentorBonus\)/);
  assert.match(ts, /Math\.round\(mentorBonus\/5\)/);
});

test('Career experiences can evolve hidden traits in a bounded deterministic way', () => {
  assert.match(ts, /processDriverPersonalityExperience\(name:string\)/);
  assert.match(ts, /personalityExperience%8!==0/);
  assert.match(ts, /traitChanges\|\|0\)>=2/);
  assert.match(ts, /trait-evolution\|\$\{profile\.personalityExperience\}/);
  assert.match(ts, /this\.processDriverPersonalityExperience\(name\)/);
});

test('Personality evolution state is persisted and migrated safely', () => {
  assert.match(models, /personalityExperience\?:number/);
  assert.match(models, /lastTraitChangeSeason\?:number/);
  assert.match(models, /traitChanges\?:number/);
  assert.match(ts, /personalityExperience:Math\.max\(0,Math\.floor\(Number\(profile\.personalityExperience\)\|\|0\)\)/);
  assert.match(ts, /driverCareerProfiles:this\.driverCareerProfiles/);
});
