const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds bounded persistent media reputation and journalist profiles', () => {
  assert.match(app, /careerMediaReputation = 50/);
  assert.match(app, /careerJournalistRelationships: Record<string,CareerJournalistProfile>/);
  assert.match(app, /trust:Math\.max\(0,Math\.min\(100/);
  assert.match(app, /careerJournalistRelationships:this\.careerJournalistRelationships/);
  assert.match(app, /careerMediaPrompts=\[\]; this\.careerMediaReputation=50; this\.careerJournalistRelationships=\{\}/);
});
test('post-race media prompts are assigned named journalists', () => {
  assert.match(app, /careerJournalistForRound\(round:number\):string/);
  assert.match(app, /journalist:this\.careerJournalistForRound\(race\.round\)/);
  assert.match(app, /careerJournalistStanding\(profile:CareerJournalistProfile\)/);
});
test('interview answers have distinct reputation, trust, access and pressure effects', () => {
  assert.match(app, /response==='confident'.*careerMediaReputation=Math\.min/);
  assert.match(app, /response==='protect-driver'.*journalist\.trust=Math\.min/);
  assert.match(app, /journalist\.access=Math\.min\(100,journalist\.access\+2\)/);
  assert.match(app, /Press responses are only available between race weekends/);
});
test('media room exposes reporter trust and access plus ongoing journalist relationships', () => {
  assert.match(app, /asked by \{\{ prompt\.journalist/);
  assert.match(app, /<h2>Journalists<\/h2>/);
  assert.match(app, /<small>Media<\/small><b>\{\{ careerMediaReputation \}\}/);
});
test('journalist profiles are validated on load and older saves default safely', () => {
  assert.match(app, /this\.careerMediaReputation=Number\.isFinite\(parsed\.careerMediaReputation\)/);
  assert.match(app, /this\.careerJournalistRelationships=parsed\.careerJournalistRelationships/);
  assert.match(app, /careerMediaPrompts=Array\.isArray\(parsed\.careerMediaPrompts\)/);
});
test('Styling is responsive only', () => {
  assert.match(css, /Media reputation and journalist relationships/);
  assert.match(css, /@media\(max-width:640px\)\{\.journalist-interview-strip/);
});
