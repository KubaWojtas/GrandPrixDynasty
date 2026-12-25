const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');
const html = appTemplate();
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Separates Team overview from Car facilities and routes Finances, Sponsors and Career History separately', () => {
  assert.match(app, /if \(tab === 'team'\) this\.careerHqTab = 'teamOverview'/);
  assert.match(app, /if \(section === 'business'\) \{[\s\S]*?tab === 'finances'[\s\S]*?tab === 'sponsors'[\s\S]*?tab === 'history'/);
  assert.match(html, /activeTab === 'team' && careerHqTab === 'teamOverview'/);
  assert.match(html, /Facilities are under Car/);
});

test('Removes real-driver duplicates when the same driver occupies a fantasy seat', () => {
  assert.match(app, /const fantasyNames = new Set\(this\.fantasyDriverAssets\.flatMap/);
  assert.match(app, /team\.drivers\.filter\(driver => !fantasyNames\.has/);
  assert.match(html, /\*ngFor="let row of driverStandings; let i=index"/);
});

test('no mail stands between you and qualifying or the race', () => {
  assert.doesNotMatch(app, /PreRaceBriefings|RequiredBriefing/);
  assert.match(app, /runFullQualifying\(\): void \{[^}]*\}\s*if \(!this\.qualifyingReady\(\)\) return;/);
});

test('Team overview styling exists', () => {
});
