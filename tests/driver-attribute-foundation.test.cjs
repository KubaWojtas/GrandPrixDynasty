const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('driver attributes define the ten visible skill dimensions', () => {
  for (const key of ['qualifying','racePace','consistency','racecraft','tyreManagement','wetWeather','starts','defending','feedback','composure']) {
    assert.match(app, new RegExp(`key:'${key}'`));
  }
  assert.match(app, /readonly driverAttributeDefinitions/);
});

test('overall driver rating is calculated from weighted attributes', () => {
  assert.match(app, /driverOverallFromAttributes\(attributes:Record<DriverAttributeKey,number>\)/);
  assert.match(app, /driverAttributeWeights/);
  assert.match(app, /asset\.rating=this\.driverOverallFromAttributes\(profile\.attributes\)/);
});

test('legacy driver saves migrate to attributes and preserve potential separately', () => {
  assert.match(app, /driverAttributeProfile\(name:string, baseRating=70, potential\?:number\)/);
  assert.match(app, /migrateDriverAttributeProfiles\(\)/);
  assert.match(app, /driverAttributeProfiles:this\.driverAttributeProfiles/);
  assert.match(app, /parsed\.driverAttributeProfiles/);
  assert.match(app, /potential:Math\.max\(overall/);
});

test('driver attributes and recent development are visible in the existing Team HQ driver panel', () => {
  assert.match(app, /class="drivers-skills"/);
  assert.match(app, /driverAttributeValue\(name, stat\.key, driver\.rating\)/);
  assert.match(app, /driverAttributeHistory\(name\)/);
  assert.match(css, /@media\(max-width:760px\)\{[^}]*\}*[^@]*\.drivers-skills/);
});

test('race development and ageing change attributes rather than editing overall rating directly', () => {
  assert.match(app, /changeDriverAttribute\(name,attribute,1,/);
  assert.match(app, /Age-related decline/);
  assert.match(app, /profile\.history=\[\{year:this\.seasonYear/);
});
