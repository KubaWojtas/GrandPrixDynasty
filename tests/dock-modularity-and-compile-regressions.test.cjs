const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('main navigation is split into seven standalone dock item components', () => {
  const html = appTemplate();
  // The dock is its own page component, which imports the seven items.
  const ts = read('src/app/pages/dock.component.ts');
  const names = ['hq','inbox','team','car','finances','season','search'];
  for (const name of names) {
    assert.match(html, new RegExp(`<gpd-${name}-dock-item\\b`), `missing ${name} dock component usage`);
    assert.ok(fs.existsSync(path.join(root, `src/app/dock/${name}-dock-item.component.ts`)), `missing ${name} component file`);
  }
  const imports = /imports: \[([^\]]*)\]/.exec(ts)[1];
  for (const item of ['Hq', 'Inbox', 'Team', 'Car', 'Finances', 'Season', 'Search']) assert.ok(imports.includes(`${item}DockItemComponent`), item);
});

test('finance destination tabs are contained in one valid nav element', () => {
  const html = appTemplate();
  assert.match(html, /<nav class="destination-tabs finance-destination-tabs"[\s\S]*?<\/nav>/);
  assert.doesNotMatch(html, /<\/nav>\s*<button[^>]*>\s*<span>€<\/span> Finances/);
});

test('command palette hqTab union includes all financial destinations', () => {
  const models = read('src/app/app.models.ts');
  for (const tab of ['cashFlow','commitments','transactions','reports']) {
    assert.match(models, new RegExp(`hqTab\\?:[^;]*['"]${tab}['"]`));
  }
});
