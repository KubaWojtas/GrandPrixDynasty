const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const component = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const template = appTemplate();
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('driver ambition and personality shape recruitment preferences', () => {
  assert.match(component, /driverNegotiationPersonality\(name:string\)/);
  for (const trait of ['ambitious','team-player','perfectionist','model-citizen','professional','fickle','pressure-sensitive','independent','workaholic','resilient']) assert.match(component, new RegExp(`trait==='${trait}'`));
  for (const ambition of ['championship','stability','leadership']) assert.match(component, new RegExp(`relation\.ambition==='${ambition}'`));
});

test('personality and ambition affect salary demand and package evaluation', () => {
  assert.match(component, /personality\.salaryAdjustment/);
  assert.match(component, /personality\?\.packageAdjustment/);
  assert.match(component, /driverNegotiationPersonality\(this\.marketNegotiationDriver\.name\)/);
});

test('recruitment meeting explains what the driver values', () => {
  assert.match(template, /driverNegotiationPersonality\(target\.name\)\.label/);
  assert.match(template, /driverNegotiationPersonality\(target\.name\)\.preference/);
  assert.match(styles, /\.market-personality-insight/);
});
