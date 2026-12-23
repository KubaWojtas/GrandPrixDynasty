const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const html = appTemplate();

test('active garage conflict generates driver radio messages during close race battles', () => {
  assert.match(ts, /politics\.phase === 'conflict' \|\| politics\.phase === 'transfer-demand'/);
  assert.match(ts, /questioning the team hierarchy over the radio/);
});

test('race decision explains contract politics and offers a defiance choice only during an active dispute', () => {
  assert.match(ts, /Garage politics reaches the track/);
  assert.match(html, /applyRaceDecision\('ignore'\)/);
  assert.match(html, /Let the unhappy driver ignore orders/);
});

test('ignoring team orders changes race outcome and records relationship consequences', () => {
  assert.match(ts, /choice === 'race' \|\| choice === 'ignore'/);
  assert.match(ts, /defiance \? TEAMMATE_CONTACT_DEFIANT : TEAMMATE_CONTACT_RACING/);
  assert.match(ts, /pair\.friction = Math\.min\(100, pair\.friction \+ 4\)/);
  assert.match(ts, /Team orders ignored on track/);
  assert.match(ts, /'ignore' \? 'the unhappy driver ignored the team instruction/);
});
