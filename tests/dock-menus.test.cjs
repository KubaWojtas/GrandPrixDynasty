const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const dock = fs.readFileSync(path.join(__dirname, '../src/app/features/dock.feature.ts'), 'utf8');

test('each section icon opens a page menu with badges above the dock', () => {
  for (const section of ['team', 'car', 'business', 'season']) {
    assert.match(html, new RegExp(`data-dock-section="${section}"[^>]*\\[count\\]="dockSectionBadge\\('${section}'\\)"`));
  }
  assert.match(html, /\(mouseover\)="onDockHover\(\$event\)"/);
  assert.match(html, /class="dock-flyout" \*ngIf="dockFlyoutSection"/);
  // The menu is its own component; the parent passes in the open section.
  assert.match(fs.readFileSync('src/app/app.component.html', 'utf8'), /gpdDockFlyout \[g\]="this" \[section\]="dockFlyoutSection">/);
  assert.match(html, /\*ngFor="let page of dockSubPages\(section\)"/);
  assert.match(html, /class="dock-flyout-badge"/);
  assert.match(dock, /matchMedia\('\(hover: none\)'\)/, 'touch screens open the menu on tap');
});

test('page menus cover every tab of the section', () => {
  for (const label of ["'Drivers'", "'Staff'", "'Academy & market'", "'Contracts'", "'Development'", "'Facilities'", "'Cash flow'", "'Sponsors'", "'Race weekend'", "'Standings'", "'Career history'"]) assert.ok(dock.includes(label), label);
});

test('the dock has a next-step button that follows the stage of the career', () => {
  assert.match(html, /class="dock-next-step"[^>]*\(click\)="runDockNextStep\(\)"/);
  for (const key of ['briefings', 'strategy', 'start-race', 'qualifying', 'travel', 'awards', 'offseason', 'live-race']) assert.ok(dock.includes(`'${key}'`), key);
  assert.match(dock, /case 'start-race': this\.navigateDock\('season', 'race'\); this\.strategyScreenOpen = false; this\.simulateRace\(\)/);
});

test('content and messages stay clear of the dock', () => {
  assert.match(css, /\.app-shell > \.main\{padding-bottom:150px!important\}/);
  assert.match(css, /\.toast\{bottom:122px!important/);
});
