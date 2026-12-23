const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');

test('Creates one pre-race press conference per round with a rival mind-game and transfer rumour context', () => {
  assert.match(ts, /holdPreRacePressConference\(\):void/);
  assert.match(ts, /careerPressConferenceUsedThisRound/);
  assert.match(ts, /Transfer speculation is growing around/);
  assert.match(ts, /rival-team mind game/);
  assert.match(ts, /careerRivalMindGames/);
});

test('Offers distinct call-out and deflection responses with different consequences', () => {
  assert.match(ts, /response==='call-out-rival'/);
  assert.match(ts, /response==='deflect-rival'/);
  assert.match(ts, /challenged a rival/);
  assert.match(ts, /redirected attention to the weekend/);
  assert.match(html, /Call out the rival/);
  assert.match(html, /Ignore the mind games/);
});

test('Persists press-conference usage and rival paddock headlines', () => {
  assert.match(ts, /careerPressConferenceRounds:this\.careerPressConferenceRounds/);
  assert.match(ts, /careerRivalMindGames:this\.careerRivalMindGames/);
  assert.match(ts, /parsed\.careerPressConferenceRounds/);
  assert.match(ts, /parsed\.careerRivalMindGames/);
});

test('Keeps journalist relationships and media decisions in the compact living paddock panel', () => {
  assert.match(html, /Hold a press conference/);
  assert.match(html, /<h2>Journalists<\/h2>/);
  assert.match(html, /<h2>Rival mind games<\/h2>/);
  assert.match(models, /'call-out-rival'\|'deflect-rival'/);
});
