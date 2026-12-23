const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const html = appTemplate();
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Moves account and local/cloud save controls behind the profile icon', () => {
  assert.match(html, /profile-launcher[^>]*openProfilePanel/);
  assert.match(html, /\*ngIf="profilePanelOpen"/);
  assert.match(html, /EXPORT SAVE · DOWNLOAD/);
  assert.match(html, /IMPORT SAVE · RESTORE/);
  const topbar = html.slice(html.indexOf('<header class="topbar"'), html.indexOf('</header>', html.indexOf('<header class="topbar"')));
  assert.doesNotMatch(topbar, /EXPORT SAVE|IMPORT SAVE|command-launcher/);
  assert.match(ts, /openProfilePanel\(\): void/);
  assert.match(css, /\.profile-overlay/);
});

test('Places search at the end of the navigation dock', () => {
  const dock = html.match(/<nav class="icon-dock"[\s\S]*?<\/nav>/)?.[0] || '';
  assert.match(fs.readFileSync(path.join(root, 'src/app/dock/search-dock-item.component.ts'), 'utf8'), /dock-search-item/);
  assert.ok(dock.indexOf('gpd-search-dock-item') > dock.lastIndexOf('gpd-team-dock-item'));
});

test('Adds expandable team profiles with finance, philosophy and goals', () => {
  assert.match(html, /toggleConstructorPreview\(team\.name\)/);
  assert.match(html, /SEASON FINANCES/);
  assert.match(html, /TEAM PHILOSOPHY/);
  assert.match(html, /BOARD GOALS/);
  assert.match(ts, /constructorPreviewBudget\(team: Constructor\)/);
  assert.match(ts, /constructorPreviewPhilosophy\(team: Constructor\)/);
  assert.match(ts, /constructorPreviewGoal\(team: Constructor\)/);
});

test('Removes redundant Alerts controls in favour of normal mail', () => {
  assert.doesNotMatch(html, /mailFilter='alerts'/);
  assert.doesNotMatch(html, /filteredInboxAlertItems/);
  assert.doesNotMatch(html, /notification-launcher/);
  assert.doesNotMatch(html, /notification-center-backdrop/);
  assert.match(ts, /mailFilter: 'all'\|'unread'\|'medical'\|'opportunities'\|'race'/);
});
