const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Starts new players in existing-constructor career selection', () => {
  assert.match(app, /\*ngIf="!homeScreenOpen && !careerStarted"/);
  assert.match(app, /\*ngFor="let team of constructors"/);
  assert.match(app, /startCareer\(team\)/);
  assert.match(app, /GRAND PRIX DYNASTY/);
});

test('Assigns the selected constructor two current drivers and team identity', () => {
  assert.match(app, /selectedCareerConstructorName = team\.name/);
  assert.match(app, /team\.drivers\[0\]\.name/);
  assert.match(app, /team\.drivers\[1\]\.name/);
  assert.match(app, /this\.teamName = team\.name/);
});

test('Uses the existing qualifying and race simulator, excluding duplicate selected-team cars', () => {
  assert.match(app, /runQualifying\(\): void/);
  assert.match(app, /simulateRace\(fastForward = false\): void/);
  assert.match(app, /this\.careerStarted && team\.name === this\.selectedCareerConstructorName\) continue/);
});

test('Adds a persistent Career HQ, calendar preview and save fields', () => {
  assert.match(app, /activeTab === 'career'/);
  assert.match(app, /careerCalendarPreview/);
  assert.match(app, /careerStarted:this\.careerStarted/);
  assert.match(app, /selectedCareerConstructorName:this\.selectedCareerConstructorName/);
  assert.match(app, /completedRaces:this\.completedRaces/);
});

test('Career mode backs up old saves without exposing a legacy draft continuation', () => {
  assert.doesNotMatch(app, /continueLegacySave\(\)/);
  assert.match(app, /f1-draft-race-v2-legacy-backup/);
  assert.match(app, /legacySaveAvailable/);
  assert.doesNotMatch(app, /Legacy draft & roster/);
  assert.doesNotMatch(app, /My fantasy team & draft/);
});

test('Career UI is responsive, uses career branding, and contains no visible stage labels', () => {
  assert.match(css, /\.career-constructor-grid/);
  assert.match(css, /@media\(max-width:620px\)\{\.career-constructor-grid/);
  assert.doesNotMatch(app.slice(0, app.indexOf('})\nexport class AppComponent')), /STAGE \\d+|Stage \\d+/);
});
