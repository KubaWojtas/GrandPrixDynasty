const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();

test('Finances has four tabs', () => {
  const nav = html.match(/aria-label="Finances sections"[\s\S]*?<\/nav>/)?.[0] || '';
  for (const label of ['Overview', 'Sponsors', 'Fans', 'Transactions']) assert.match(nav, new RegExp(label));
  assert.equal((nav.match(/<button type="button"/g) || []).length, 4);
});

test('Routes every finance tab to its own panel', () => {
  for (const tab of ['finances', 'sponsors', 'transactions']) {
    assert.match(app, new RegExp(`tab === '${tab}'`));
    assert.match(html, new RegExp(`careerHqTab !== '${tab}'`));
  }
});
