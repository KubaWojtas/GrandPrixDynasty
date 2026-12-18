const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('Adds persistent world memory and event-driven race narratives', () => {
  assert.match(source, /type CareerWorldEvent/);
  assert.match(source, /recordRaceNarrative\(race:Race\)/);
  assert.match(source, /this\.recordRaceNarrative\(completed\)/);
  assert.match(source, /careerWorldEvents:this\.careerWorldEvents/);
  assert.match(source, /parsed\.careerWorldEvents/);
});

test('Connects media responses to reputation and relationships', () => {
  assert.match(source, /respondToCareerMedia\(/);
  assert.match(source, /careerMediaPrompts/);
  assert.match(source, /protect-driver/);
  assert.match(source, /this\.teamReputation=Math\.min/);
  assert.match(source, /driverRelationsNews/);
});

test('Includes consequential debrief decisions and team politics', () => {
  assert.match(source, /applyCareerDebriefChoice\(/);
  assert.match(source, /resolveCareerPolitics\(/);
  assert.match(source, /careerDebriefChoices/);
  assert.match(source, /careerPoliticsTension/);
  assert.match(source, /Prioritise technical learning/);
  assert.match(source, /Back the drivers/);
  assert.match(source, /Focus on reliability/);
});

test('Exposes team identity, event history and career archive UI', () => {
  assert.match(source, /<h2>What happened<\/h2>/);
  assert.match(source, /Known as: \{\{ careerTeamIdentity\.signature \}\}/);
  assert.match(source, /careerWorldEvents\.slice\(0,8\)/);
  assert.match(source, /careerSeasonHistory\.length/);
  assert.match(css, /living-paddock-panel/);
});
