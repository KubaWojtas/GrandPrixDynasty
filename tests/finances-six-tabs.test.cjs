const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Gives Finances six focused tabs', () => {
  const nav = html.match(/aria-label="Finances sections"[\s\S]*?<\/nav>/)?.[0] || '';
  for (const label of ['Overview', 'Cash flow', 'Commitments', 'Sponsors', 'Transactions', 'Reports']) assert.match(nav, new RegExp(label));
  assert.equal((nav.match(/<button type="button"/g) || []).length, 6);
});

test('Routes every finance tab to its own panel', () => {
  for (const tab of ['finances', 'cashFlow', 'commitments', 'sponsors', 'transactions', 'reports']) {
    assert.match(app, new RegExp(`tab === '${tab}'`));
    assert.match(html, new RegExp(`careerHqTab !== '${tab}'`));
  }
});

test('Separates cash-flow and commitment views from the overview', () => {
  const overviewLine = html.split('\n').find(line => line.includes('aria-label="Financial overview"')) || '';
  assert.doesNotMatch(overviewLine, /projectedNextRaceNet/);
  assert.match(html, /\[hidden\]="careerHqTab !== 'cashFlow'"[\s\S]*?<h2>The next race<\/h2>/);
  assert.match(html, /\[hidden\]="careerHqTab !== 'commitments'"[\s\S]*?<h2>What's coming up<\/h2>/);
  assert.match(html, /<small>Cash now<\/small>/);
});

test('Keeps the six tabs compact and responsive', () => {
  assert.match(css, /\.finance-destination-tabs\{display:grid;grid-template-columns:repeat\(6,minmax\(0,1fr\)\)/);
  assert.match(css, /@media\(max-width:900px\)\{\.app-shell \.finance-destination-tabs\{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
});
