const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate() + '\n' + [...fs.readdirSync(path.join(root, 'src/app/dock')).filter(name => name.endsWith('.ts')).map(name => fs.readFileSync(path.join(root, 'src/app/dock', name), 'utf8'))].join('\n'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Replaces overlapping grouped dock parents with seven clear destinations', () => {
  for (const label of ['Home', 'Team', 'Car', 'Finances', 'Season', 'Inbox', 'Search']) assert.match(app, new RegExp(`class=\"dock-label\">${label}<`));
  assert.match(app, /activeDockSection: 'hq' \| 'team' \| 'car' \| 'business' \| 'season' \| 'inbox'/);
  assert.match(app, /navigateDock\(section: 'hq' \| 'team' \| 'car' \| 'business' \| 'season' \| 'inbox', tab: string\)/);
  assert.doesNotMatch(app, /aria-haspopup="true"/);
});

test('Team, Car, Business and Season expose contextual subsection navigation', () => {
  for (const subsection of ["navigateDock('team','drivers')", "navigateDock('team','staff')", "navigateDock('team','market')", "navigateDock('car','development')", "navigateDock('car','team')", "navigateDock('business','finances')", "navigateDock('season','race')", "navigateDock('season','standings')", "navigateDock('season','analysis')"]) assert.ok(app.includes(subsection));
  assert.match(app, /aria-label="Team sections"/);
  assert.match(app, /aria-label="Car sections"/);
  assert.match(app, /aria-label="Finances sections"/);
  assert.match(app, /aria-label="Season sections"/);
});

test('Dock navigation keeps search last and is responsive with short labels', () => {
  const dock = app.slice(app.indexOf('<nav class="icon-dock"'), app.indexOf('</nav>', app.indexOf('<nav class="icon-dock"')));
  assert.ok(dock.indexOf('gpd-search-dock-item') > dock.indexOf('gpd-inbox-dock-item'));
  assert.match(css, /\.destination-tabs/);
  assert.match(css, /@media\(max-width:700px\)/);
});
