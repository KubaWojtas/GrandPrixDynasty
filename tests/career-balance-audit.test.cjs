'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('Exposes a repeatable balance audit command', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['audit:balance'], 'node scripts/career-balance-audit.cjs');
});
test('Balance audit uses the game\'s real car rules', () => {
  const script = fs.readFileSync(path.join(root, 'scripts/career-balance-audit.cjs'), 'utf8');
  assert.match(script, /grid-seasons\.cjs/);
  assert.match(fs.readFileSync(path.join(root, 'scripts/grid-seasons.cjs'), 'utf8'), /loadTs\('src\/app\/domain\/car-design\.ts'\)/);
});
test('Balance audit measures competitiveness and regulation adaptation', () => {
  const script = fs.readFileSync(path.join(root, 'scripts/career-balance-audit.cjs'), 'utf8');
  assert.match(script, /rankMobility/);
  assert.match(script, /costCapRate/);
  assert.match(script, /regulationAdaptations/);
  assert.match(script, /--json/);
});
test('Audit explicitly discloses its simulation limitations', () => {
  const script = fs.readFileSync(path.join(root, 'scripts/career-balance-audit.cjs'), 'utf8');
  assert.match(script, /not a full race or browser simulation/);
});
