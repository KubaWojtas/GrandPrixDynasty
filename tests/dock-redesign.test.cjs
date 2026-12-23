const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = appTemplate();
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Dock has exactly seven clear destinations with Search last', () => {
  const start = app.indexOf('<nav class="icon-dock"');
  const end = app.indexOf('</nav>', start);
  const dock = app.slice(start, end);
  const componentNames = [...dock.matchAll(/<gpd-([a-z]+)-dock-item/g)].map(match => match[1]);
  assert.deepEqual(componentNames, ['hq', 'inbox', 'team', 'car', 'finances', 'season', 'search']);
  const componentSource = fs.readdirSync(path.join(root, 'src/app/dock')).map(name => fs.readFileSync(path.join(root, 'src/app/dock', name), 'utf8')).join('\n');
  for (const label of ['Home', 'Inbox', 'Team', 'Car', 'Finances', 'Season', 'Search']) assert.match(componentSource, new RegExp(`class="dock-label">${label}<`));
  assert.doesNotMatch(dock, /aria-haspopup/);
});

test('Dock sections navigate directly and expose grouped subsections in the page', () => {
  assert.match(ts, /navigateDock\(section: 'hq' \| 'team' \| 'car' \| 'business' \| 'season' \| 'inbox', tab: string\): void/);
  for (const name of ['Team sections', 'Car sections', 'Finances sections', 'Season sections']) assert.ok(app.includes(`aria-label="${name}"`));
  for (const tab of ["navigateDock('team','drivers')", "navigateDock('team','staff')", "navigateDock('team','market')", "navigateDock('car','development')", "navigateDock('business','finances')", "navigateDock('season','race')", "navigateDock('season','standings')", "navigateDock('season','analysis')"]) assert.ok(app.includes(tab));
});

test('New dock keeps the profile/settings top bar and responsive short-label styling', () => {
  assert.match(app, /class="settings-launcher"/);
  assert.match(app, /class="profile-launcher"/);
  assert.match(css, /\.destination-tabs/);
  assert.match(css, /\.app-shell > \.icon-dock \.dock-label \{ font-size:10px/);
});
