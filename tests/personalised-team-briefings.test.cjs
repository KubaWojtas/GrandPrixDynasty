const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Team principal briefings are contextual, data-derived and limited to six insights', () => {
  assert.match(app, /get teamPrincipalBriefings\(/);
  assert.match(app, /return items\.sort\(\(a,b\)=>order\[a\.severity\]-order\[b\.severity\]\)\.slice\(0,6\)/);
  assert.match(app, /powerUnitNeedsAttention/);
  assert.match(app, /careerOverviewAverageMorale < 50/);
  assert.match(app, /hasExpiringDriverContracts/);
  assert.match(app, /staffCareerMoves\.length/);
  assert.match(app, /careerBudget < 2000000/);
});

test('Briefings include actionable context for development, team culture and board pressure', () => {
  assert.match(app, /CAR DEVELOPMENT/);
  assert.match(app, /TEAM CULTURE/);
  assert.match(app, /BOARD & MEDIA/);
  assert.match(app, /Why it matters:/);
  assert.match(app, /openTeamPrincipalBriefing\(item\)/);
});

test('Briefings adapt to live race, race weekend, off-season and between-race phases', () => {
  assert.match(app, /this\.careerPhaseKey === 'race-live'/);
  assert.match(app, /this\.careerPhaseKey === 'race-weekend'/);
  assert.match(app, /this\.careerPhaseKey === 'off-season'/);
  assert.match(app, /this\.careerPhaseKey === 'between-races'/);
});

test('Briefing actions route to existing screens without changing simulation state', () => {
  assert.match(app, /openTeamPrincipalBriefing\(item:[\s\S]*?this\.activeTab=item\.tab/);
  assert.match(app, /if\(item\.tab==='career' && item\.hqTab\) this\.careerHqTab=item\.hqTab/);
  assert.match(app, /this\.save\(\);/);
  assert.match(app, /Briefings are generated from the current saved career state/);
});

test('Briefing panel is accessible and styled for responsive layouts and reduced motion', () => {
  assert.match(app, /aria-label="Personalised team principal briefings"/);
  assert.match(app, /principal-briefing-card.*data-severity/);
  assert.match(css, /Personalised team-principal briefings/);
  assert.match(css, /data-severity="urgent"/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /prefers-reduced-motion:reduce\).*principal-briefing-card/s);
});
