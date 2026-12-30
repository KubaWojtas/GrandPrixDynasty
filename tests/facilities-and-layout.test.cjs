const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('main content is centered on desktop and mobile with icon dock', () => {
  assert.match(css, /\.app-shell > \.main\{margin-left:auto!important;margin-right:auto!important;width:100%;max-width:1600px/);
  assert.match(css, /@media\(max-width:700px\)\{\.app-shell > \.main\{margin-left:auto!important;margin-right:auto!important;width:100%!important/);
});

test('Career HQ exposes the persistent facilities tab and three upgrade tracks', () => {
  assert.match(app, /<h2>Facilities<\/h2>/);
  assert.match(app, /careerHqTab !== 'team'.*?<h2>Facilities<\/h2>/s);
  assert.match(app, /Driver-in-loop simulator/);
  assert.match(app, /Wind tunnel & CFD lab/);
  assert.match(app, /Pit crew training centre/);
  assert.match(app, /upgradeFacility\(facility\.key\)/);
});

test('facility upgrades charge the career ledger and persist in local save data', () => {
  assert.match(app, /this\.recordFinance\(`\$\{facility\.name\} construction · level \$\{proposal\.targetLevel\}`,proposal\.cost,'expense'\)/);
  assert.match(app, /facilityConstruction\[key\]=\{targetLevel:proposal\.targetLevel,daysRemaining:days/);
  assert.match(app, /decideFacilityProposal/);
  assert.match(app, /facilities:this\.facilities/);
  assert.match(app, /this\.facilities = \{simulator:Math\.max\(0,Math\.min\(3,Number\(parsed\.facilities\?\.simulator\)\|\|0\)\)/);
});

test('facility benefits are connected to pace, R&D quality and pit-stop timing', () => {
  assert.match(app, /return this\.facilities\.simulator \* 0\.008/);
  assert.match(app, /1 \+ \(rawQualityEstimate - 1\) \* \(1 - this\.facilities\.windTunnel \* 0\.12 \* \(\(this\.facilityCondition\.windTunnel\?\?100\)\/100\)\)/);
  assert.match(app, /entry\.fantasy \? this\.ownPitFactor\(\) : 1/);
  assert.match(app, /pitWall\.pitCrewFactor\(this\.facilities\.pitCrew, this\.facilityCondition\.pitCrew/);
});
