const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('rival intelligence is inside existing Team HQ and does not add a navigation tab', () => {
  assert.match(app, /class="panel rival-intelligence-panel" \[hidden\]="careerHqTab !== 'team' \|\| activeDockSection === 'car'"/);
  assert.doesNotMatch(app, /<nav class="career-hq-tabs"/);
  assert.match(app, /get rivalPaddockCards\(\): RivalPaddockCard\[\]/);
});

test('rival teams maintain technical focus, discipline levels, virtual budget and regulation status', () => {
  assert.match(app, /type RivalTeamProfile =/);
  for (const field of ['focus', 'aero', 'chassis', 'reliability', 'budget', 'adaptedYear', 'lastDecision']) assert.match(app, new RegExp(field));
  assert.match(app, /defaultRivalProfile\(teamName:string, year:number\)/);
  assert.match(app, /ensureRivalProfiles\(year:number\)/);
});

test('rival development and regulation adaptation run at season transition and affect qualifying/race rating', () => {
  assert.match(app, /developRivalsForNewSeason\(year: number\)/);
  assert.match(app, /this\.developRivalsForNewSeason\(this\.seasonYear\)/);
  assert.match(app, /const affected=rule\.year===this\.seasonYear&&rule\.year>this\.startSeason/);
  assert.match(app, /this\.rivalRating\(team\.name,team\.rating\)/);
  assert.match(app, /rivalPaddockNews=\(rule\?\.major&&latest/);
});

test('rival technical profiles and paddock briefings persist across local saves and old saves migrate', () => {
  assert.match(app, /rivalTeamProfiles:this\.rivalTeamProfiles/);
  assert.match(app, /rivalPaddockNews:this\.rivalPaddockNews/);
  assert.match(app, /this\.rivalTeamProfiles = parsed\.rivalTeamProfiles/);
  assert.match(app, /this\.ensureRivalProfiles\(this\.seasonYear\)/);
});

test('rival intelligence UI is responsive', () => {
  assert.match(styles, /\.rival-intelligence-grid\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(styles, /@media\(max-width:760px\)\{\.rival-intelligence-grid\{grid-template-columns:1fr/);
});
