const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();

test('Renames Business to Finances in the main dock', () => {
  const dockItem = fs.readFileSync(path.join(root, 'src/app/dock/finances-dock-item.component.ts'), 'utf8');
  assert.match(dockItem, /aria-label="Finances" title="Finances"[\s\S]*?<span class="dock-label">Finances<\/span>/);
  assert.doesNotMatch(dockItem, /<span class="dock-label">Business<\/span>/);
});

test('Provides independent Finances, Sponsors and Career History tabs', () => {
  const nav = html.match(/aria-label="Finances sections"[\s\S]*?<\/nav>/)?.[0] || '';
  assert.match(nav, /navigateDock\('business','finances'\)/);
  assert.match(nav, /navigateDock\('business','sponsors'\)/);
  assert.match(nav, /navigateDock\('business','cashFlow'\)/);
  assert.match(nav, /navigateDock\('business','commitments'\)/);
  assert.match(nav, /navigateDock\('business','transactions'\)/);
  assert.match(nav, /navigateDock\('business','reports'\)/);
  assert.match(html, /hq-finance-panel" \[hidden\]="careerHqTab !== 'finances'"/);
  assert.match(html, /finance-single-view" \[hidden\]="careerHqTab !== 'cashFlow'"/);
  assert.match(html, /finance-single-view" \[hidden\]="careerHqTab !== 'commitments'"/);
  assert.match(html, /hq-finance-panel" \[hidden\]="careerHqTab !== 'transactions'"/);
  assert.match(html, /finance-single-view" \[hidden\]="careerHqTab !== 'reports'"/);
  assert.match(html, /hq-sponsorship-panel" \[hidden\]="careerHqTab !== 'sponsors'"/);
});

test('Moves championship progress into the Season calendar', () => {
  const start = html.indexOf("<ng-container *ngIf=\"activeTab === 'calendar'\">");
  const calendar = start < 0 ? '' : html.slice(start, html.indexOf("<ng-container *ngIf=\"activeTab === 'inbox'\">", start));
  assert.match(calendar, /completedRaces\.length \}\} of \{\{ seasonRaceCount \}\} done/);
  assert.doesNotMatch(html.match(/<ng-container \*ngIf=\"activeTab === 'career' \|\| activeTab === 'team'[\s\S]*?<\/ng-container>/)?.[0] || '', /completedRaces\.length \}\} of \{\{ seasonRaceCount \}\} done/);
});

test('Routes regulation changes and technical cycles into Season', () => {
  assert.match(html, /aria-label="Season sections"[\s\S]*?navigateDock\('season','history'\)[\s\S]*?Regulations/);
  assert.match(html, /regulation-management-panel" \[hidden\]="careerHqTab !== 'regulations'"/);
  assert.match(app, /if \(section === 'season' && tab === 'history'\) this\.careerHqTab = 'regulations';/);
});

test('Routes Business sub-tabs to the shared history outlet without merging their content', () => {
  assert.match(app, /this\.activeTab = \(section === 'business' \? 'history' : section === 'team' && tab === 'contracts' \? 'team' : tab\)/);
  assert.match(app, /if \(section === 'business'\) \{[\s\S]*?tab === 'finances'[\s\S]*?tab === 'sponsors'[\s\S]*?tab === 'history'/);
});
