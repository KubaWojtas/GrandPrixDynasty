const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const component = require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts'));
const template = appTemplate();
const models = fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8');

test('Creates a race-keyed press story when garage tension is high', () => {
  assert.match(component, /processGarageMediaAfterRace\(race:Race\)/);
  assert.match(component, /garage-media-\$\{this\.seasonYear\}-\$\{race\.round\}/);
  assert.match(component, /this\.processGarageMediaAfterRace\(race\)/);
});

test('Offers public support, a measured response and criticism', () => {
  assert.match(component, /respondToDriverMedia\(mailId:string,choice:'back'\|'balanced'\|'criticise'\)/);
  for (const choice of ['back', 'balanced', 'criticise']) assert.match(template, new RegExp(`respondToDriverMedia\\(mail\\.id,'${choice}'\\)`));
});

test('Tracks formal warnings and escalates repeated public dissent', () => {
  assert.match(component, /driverDisciplinaryWarnings/);
  assert.match(component, /driver-discipline-\$\{this\.seasonYear\}/);
  assert.match(component, /resolveDriverDiscipline\(mailId:string,choice:'warning'\|'private'\|'drop'\)/);
  assert.match(template, /resolveDriverDiscipline\(mail\.id,'drop'\)/);
});

test('Persists warnings and treats new decisions as interactive actions', () => {
  assert.match(component, /driverDisciplinaryWarnings:this\.driverDisciplinaryWarnings/);
  assert.match(component, /parsed\.driverDisciplinaryWarnings/);
  assert.match(component, /'driver-media-response','driver-discipline'/);
  assert.match(models, /'driver-media-response'\|'driver-discipline'/);
});
