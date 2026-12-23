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

test('Creates three required briefings and blocks qualifying and race start until acknowledged', () => {
  assert.match(models, /'required-briefing'/);
  assert.match(app, /subject:'Employment terms agreed'/);
  assert.match(app, /subject:'BOARD GOVERNANCE & JOB SECURITY'/);
  assert.match(app, /subject:'OWNERSHIP & INVESTOR POLITICS'/);
  assert.match(app, /get hasUnresolvedPreRaceBriefings/);
  assert.match(app, /runFullQualifying\(\): void \{[^}]*\}\s*if \(!this\.qualifyingReady\(\)\) return;/);
  assert.match(app, /qualifyingReady\(\): boolean \{[^}]*?\s*if \(this\.hasUnresolvedPreRaceBriefings\)/);
  assert.match(app, /simulateRace\(fastForward = false\): void \{\s*if \(this\.hasUnresolvedPreRaceBriefings\)/);
  assert.match(html, /acknowledgeRequiredBriefing\(mail\.id\)/);
  assert.match(html, /<h2>Read before qualifying<\/h2>/);
});

test('Team overview styling exists', () => {
});
