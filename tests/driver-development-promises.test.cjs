const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const component = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const template = appTemplate();
const models = fs.readFileSync('src/app/app.models.ts', 'utf8');

test('driver recruitment and renewal can include a specific technical development promise', () => {
  assert.match(component, /marketNegotiationDevelopmentPromise:\s*'none'\|'aero'\|'chassis'\|'reliability'/);
  assert.match(template, /CAR DEVELOPMENT PROMISE/, 'renewal');
  assert.match(template, /\[\(ngModel\)\]="marketNegotiationDevelopmentPromise"/, 'recruitment');
  assert.match(template, /Prioritise aerodynamics/);
  assert.match(template, /Prioritise chassis &amp; grip/);
  assert.match(template, /Prioritise reliability/);
});

test('development promises are attached to signed and renewed driver contracts', () => {
  assert.match(component, /signedContract\.developmentPromise=this\.marketNegotiationDevelopmentPromise/);
  assert.match(component, /contract\.developmentPromise=this\.marketNegotiationDevelopmentPromise/);
  assert.match(models, /developmentPromise\?: 'none'\|'aero'\|'chassis'\|'reliability'/);
});

test('pre-contracts preserve development promises until the driver arrives', () => {
  assert.match(component, /developmentPromise:this\.marketNegotiationDevelopmentPromise/);
  assert.match(component, /developmentPromise:agreement\.developmentPromise\|\|'none'/);
  assert.match(component, /developmentPromiseDueYear/);
});

test('missed technical promises reduce trust and are remembered by the agent', () => {
  assert.match(component, /developmentPromiseResolved=true/);
  assert.match(component, /recordAgentOutcome\(name,`The promised \$\{key\} development investment was not delivered/);
  assert.match(component, /'promise-broken'/);
  assert.match(component, /developmentPromiseBaseline/);
});

test('technical promises survive save and load', () => {
  assert.match(component, /developmentPromise:\['none','aero','chassis','reliability'\]/);
  assert.match(component, /developmentPromiseResolved:!!value\?\.developmentPromiseResolved/);
});
