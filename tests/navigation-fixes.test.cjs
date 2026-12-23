const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();
const dockComponents = fs.readdirSync(path.join(root, 'src/app/dock')).map(name => fs.readFileSync(path.join(root, 'src/app/dock', name), 'utf8')).join('\n');

test('Syncs Team and Car navigation with the legacy panel state', () => {
  assert.match(app, /if \(section === 'team'\)\s*\{[\s\S]*?if \(tab === 'team'\) this\.careerHqTab = 'teamOverview';[\s\S]*?if \(tab === 'drivers'\) this\.careerHqTab = 'drivers';[\s\S]*?if \(tab === 'staff'\) this\.careerHqTab = 'staff';/);
  assert.match(app, /if \(section === 'car'\)\s*\{[\s\S]*?if \(tab === 'development'\) this\.careerHqTab = 'development';[\s\S]*?if \(tab === 'team'\) this\.careerHqTab = 'team';/);
});

test('Makes the Car subsection active state follow the selected subsection', () => {
  assert.match(html, /aria-label="Car sections"[\s\S]*?\[class\.active\]="activeTab === 'development' && carViewTab === 'spec'"/);
  assert.match(html, /aria-label="Car sections"[\s\S]*?\[class\.active\]="activeTab === 'team' && careerHqTab === 'team'"/);
});

test('Keeps the Car facilities subsection focused on facilities rather than Team-only panels', () => {
  assert.match(html, /class="facilities" \[hidden\]="careerHqTab !== 'team'"/);
  assert.match(html, /\[hidden\]="careerHqTab !== 'team' \|\| activeDockSection === 'car'"/);
});

test('Places Inbox immediately after HQ in the main dock', () => {
  const dock = html.match(/<nav class="icon-dock"[\s\S]*?<\/nav>/)?.[0] || '';
  const hq = dock.indexOf('gpd-hq-dock-item');
  const inbox = dock.indexOf('gpd-inbox-dock-item');
  const team = dock.indexOf('gpd-team-dock-item');
  const inboxComponent = fs.readFileSync(path.join(root, 'src/app/dock/inbox-dock-item.component.ts'), 'utf8');
  assert.ok(hq >= 0 && inbox > hq && team > inbox, 'expected HQ, Inbox, Team ordering');
  assert.match(inboxComponent, /aria-label="Inbox"/);
  assert.equal((dock.match(/<gpd-inbox-dock-item\b/g) || []).length, 1, 'Inbox should appear only once in the dock');
});
