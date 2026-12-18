const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('Career HQ includes a collapsible rival-team intelligence dossier', () => {
  assert.match(app, /class="ui-card rival-intelligence-panel"/);
  assert.match(app, /openSections\['rivalTeams'\] = !openSections\['rivalTeams'\]/);
  assert.match(app, /Rival team intelligence/);
  assert.match(app, /rivalTeamIntelligence/);
});

test('rival dossier combines current standings, driver line-ups and rival profiles', () => {
  assert.match(app, /get rivalTeamIntelligence\(\)/);
  assert.match(app, /this\.constructorStandings\.slice\(\)\.sort/);
  assert.match(app, /drivers:\(constructor\?\.drivers\?\?\[\]\)\.map\(driver=>driver\.name\)/);
  assert.match(app, /championshipPosition:standingIndex>=0\?standingIndex\+1:null/);
  assert.match(app, /previousPosition:priorIndex>=0\?priorIndex\+1:null/);
});

test('each team includes simulated resource, development, board and engineering intelligence', () => {
  assert.match(app, /developmentLabel/);
  assert.match(app, /boardStyle/);
  assert.match(app, /boardExpectation/);
  assert.match(app, /opportunity/);
  assert.match(app, /risk/);
  assert.match(app, /profile\.budget/);
  assert.match(app, /team\.lastDecision/);
});

test('rival assessments distinguish rebuild opportunities from competitive moves and risks', () => {
  assert.match(app, /Strong resource base with room to turn investment into results/);
  assert.match(app, /A faster car gives you a credible platform to fight near the front/);
  assert.match(app, /High expectations may leave little time for a rebuild/);
  assert.match(app, /Regulation adaptation is still in progress/);
});

test('the dossier is explicitly collapsible and describes estimates honestly', () => {
  assert.match(app, /what their board wants\. Estimates\./);
  assert.match(app, /<h2>Other teams<\/h2>/);
});

test('rival intelligence styling adapts to mobile layouts and remains in the main stylesheet', () => {
  assert.match(css, /Rival-team intelligence and employment due diligence/);
  assert.match(css, /\.rival-intelligence-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\(max-width:760px\)\{\.rival-intelligence-grid\{grid-template-columns:1fr/);
  assert.match(css, /@media\(max-width:420px\)\{\.rival-intelligence-outlook\{grid-template-columns:1fr/);
});
