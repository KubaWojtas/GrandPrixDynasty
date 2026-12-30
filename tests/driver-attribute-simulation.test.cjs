const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = (require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(__dirname, '../src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());

test('qualifying uses qualifying and wet-weather attributes for rival and managed drivers', () => {
  assert.match(source, /driverAttributeValue\(driver\.name,'qualifying',driver\.rating\)/);
  assert.match(source, /driverAttributeValue\(driverName,'qualifying',asset\.rating\)/);
  assert.match(source, /driverWeatherPenalty=qualifyingWeatherPenalty/);
});

test('race pace, launch and tyre management attributes affect the race engine', () => {
  assert.match(source, /driverAttributeValue\(attributeName,'racePace',entry\.driverRating\)/);
  assert.match(source, /driverAttributeValue\(attributeName,'starts',entry\.driverRating\)/);
  assert.match(source, /driverAttributeValue\(attributeName,'tyreManagement',entry\.driverRating\)/);
  assert.match(source, /lapPace\.paceAdvantage\(\{paceRating:entry\.paceRating,racePaceSkill,driverRating:entry\.driverRating/);
  assert.match(source, /launchEffect=lapPace\.launchEffect\(lap, startsSkill\)/);
  assert.match(source, /tyreWearFactor=lapPace\.tyreWearFactor\(tyreManagementSkill\)/);
  const { loadTs } = require('./helpers/load-ts.cjs');
  const pace = loadTs('src/app/domain/lap-pace.ts');
  assert.ok(pace.paceAdvantage({ paceRating: 88, racePaceSkill: 90, driverRating: 80, managedCarLapTimeGain: 0 }) < pace.paceAdvantage({ paceRating: 88, racePaceSkill: 80, driverRating: 80, managedCarLapTimeGain: 0 }) , 'a higher race-pace skill makes the lap faster');
  assert.ok(pace.launchEffect(1, 90) < pace.launchEffect(1, 50), 'better starters lose less time on lap 1');
  assert.ok(pace.tyreWearFactor(90) < pace.tyreWearFactor(50), 'better tyre managers wear tyres more slowly');
});

test('racecraft and defending influence overtaking in both race calculations', () => {
  assert.match(source, /driverAttributeValue\(ahead\.driver\.name,'defending',ahead\.driverRating\)/);
  assert.match(source, /driverAttributeValue\(entry\.name,'racecraft',driverRating\)/);
  assert.match(source, /racecraftFactor\*defendingFactor/);
});

test('consistency and composure reduce variability and driver error', () => {
  assert.match(source, /driverAttributeValue\(entry\.name,'consistency',driverRating\)/);
  assert.match(source, /driverAttributeValue\(entry\.name,'composure',driverRating\)/);
  assert.match(source, /100-consistencySkill/);
  const { loadTs } = require('./helpers/load-ts.cjs');
  const risk = loadTs('src/app/domain/race-risk.ts');
  assert.match(source, /raceRisk\.lockupChance\(\{composureSkill/);
  assert.ok(risk.lockupChance({ composureSkill: 60, stuckInTraffic: false, tyreDegradation: 0 }) > risk.lockupChance({ composureSkill: 95, stuckInTraffic: false, tyreDegradation: 0 }), 'lower composure means more lock-ups');
  assert.ok(risk.incidentChance(60) > risk.incidentChance(95), 'lower composure means more driver-error retirements');
});

test('wet-weather skill changes qualifying and race wet penalties', () => {
  assert.match(source, /driverAttributeValue\(driver\.name,'wetWeather',driver\.rating\)/);
  assert.match(source, /driverAttributeValue\(entry\.name,'wetWeather',driverRating\)/);
  const weather = require('./helpers/load-ts.cjs').loadTs('src/app/domain/race-weather.ts');
  assert.ok(weather.wetGripLoss('Medium', 0.7, 95) < weather.wetGripLoss('Medium', 0.7, 60));
});
