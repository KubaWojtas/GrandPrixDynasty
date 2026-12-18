const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('Dock components import CommonModule from @angular/common', () => {
  const dir = path.join(root, 'src/app/dock');
  const files = fs.readdirSync(dir).filter(name => name.endsWith('.component.ts'));
  assert.equal(files.length, 7);
  for (const file of files) {
    const source = fs.readFileSync(path.join(dir, file), 'utf8');
    assert.match(source, /import\s*\{\s*CommonModule\s*\}\s*from\s*'@angular\/common'/, file);
    assert.doesNotMatch(source, /CommonModule[^;]*from\s*'@angular\/core'/, file);
  }
});

test('Keeps the seven agreed main dock destinations', () => {
  const html = fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8');
  for (const selector of ['gpd-hq-dock-item','gpd-inbox-dock-item','gpd-team-dock-item','gpd-car-dock-item','gpd-finances-dock-item','gpd-season-dock-item','gpd-search-dock-item']) assert.ok(html.includes(selector), selector);
});

test('Career History is reachable from Season, not the HQ subsection strip', () => {
  const html = fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8');
  const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
  assert.match(html, /navigateDock\('season','careerHistory'\)/);
  assert.match(ts, /tab === 'careerHistory'[\s\S]*careerHqTab = 'seasonFinance'/);
  assert.doesNotMatch(html, /Season &amp; Finance <small>Calendar, history &amp; budget/);
});
