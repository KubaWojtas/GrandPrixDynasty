const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const component = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const template = appTemplate();
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');

test('Angular template and shared domain models are separate files', () => {
  assert.match(component, /templateUrl: '\.\/app\.component\.html'/);
  assert.match(component, /from '\.\/app\.models'/);
  assert.ok(template.length > 300_000);
  assert.ok(models.includes('export type SponsorTarget'));
});

test('Angular template does not use unsupported arrow callbacks in expressions', () => {
  assert.doesNotMatch(template, /fantasyDriverAssets\.map\(driver =>/);
  assert.doesNotMatch(template, /driverRetentionBattle\.(?:filter|some)\(item =>/);
  assert.match(template, /fantasyDriverAssetNames/);
  assert.match(template, /driverRetentionFor\(name\)/);
});

test('command palette template bindings use public state and compatible event typing', () => {
  assert.match(component, /commandPaletteIndex = 0/);
  assert.match(component, /moveCommandSelection\(delta:number,event:Event\)/);
});
