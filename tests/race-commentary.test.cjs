const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');
const commentary = loadTs('src/app/domain/race-commentary.ts');
const risk = loadTs('src/app/domain/race-risk.ts');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const html = appTemplate();

test('simulator events become varied broadcast lines and internal notes stay out', () => {
  const pass = commentary.commentaryForEvent('Alex Albon completes an aggressive overtake on Lance Stroll on lap 12.', 12, ['Alex Albon']);
  assert.equal(pass.tone, 'overtake');
  assert.equal(pass.own, true);
  assert.match(pass.text, /Albon/);
  assert.equal(commentary.commentaryForEvent('Max Verstappen pits on lap 20 for fresh tyres (Hard).', 20, []).tone, 'pit');
  assert.equal(commentary.commentaryForEvent('SAFETY CAR deployed on lap 9 after an on-track incident.', 9, []).tone, 'flag');
  assert.equal(commentary.commentaryForEvent('Carlos Sainz retires on lap 30 with a gearbox failure.', 30, []).tone, 'retirement');
  assert.equal(commentary.commentaryForEvent('SETUP: Williams runs high downforce.', 1, []), null);
  const same = commentary.commentaryForEvent('Alex Albon locks up on lap 5 and loses time.', 5, []);
  assert.equal(same.text, commentary.commentaryForEvent('Alex Albon locks up on lap 5 and loses time.', 5, []).text, 'stable between renders');
});

test('each driver has a fixed radio voice with lines for every moment', () => {
  const persona = commentary.driverPersona('Alex Albon');
  assert.equal(persona, commentary.driverPersona('Alex Albon'));
  for (const moment of ['gain', 'loss', 'pit', 'damage', 'retire', 'points', 'lead', 'safety-car']) assert.ok(commentary.radioLine('Alex Albon', moment, 'x').length > 5);
  const source = read('src/app/domain/race-commentary.ts').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(source, /\b(he|his|him|himself)\b/i, 'commentary about real drivers uses neutral wording');
});

test('the live race shows the commentary feed and your cars pinned above the timing tower', () => {
  assert.match(html, /class="race-feed" aria-label="Live commentary"/);
  assert.match(html, /liveCommentaryFeed\(\); trackBy: trackCommentary/);
  assert.match(html, /class="race-own"/);
});

test('the live header no longer reveals the final overtake count', () => {
  assert.doesNotMatch(html, /simulated overtakes across the race/);
  assert.match(html, /liveOvertakesSoFar/);
});

test('overtakes count only real position changes, not every attack roll', () => {
  const sim = read('src/app/features/race-simulation.feature.ts');
  assert.match(sim, /passAttempts\.push\(\{ attacker: entry, defender: ahead \}\)/);
  assert.match(sim, /lapOrder\.indexOf\(attacker\) < lapOrder\.indexOf\(defender\)/);
});

test('failures are rarer and only a power-unit failure destroys the engine', () => {
  assert.ok(risk.failureChance(82) < 0.001);
  assert.equal(risk.wornEngineFailureChance(82, 70), 0, 'a healthy engine has no second chance to fail in a live race');
  assert.ok(risk.wornEngineFailureChance(82, 95) > risk.failureChance(82));
  const causes = new Set(Array.from({ length: 200 }, (_, i) => risk.mechanicalFailureCause(i * 7919)));
  assert.ok(causes.has('power unit') && causes.has('gearbox') && causes.size >= 5);
  assert.match(read('src/app/features/race-finish.feature.ts'), /\/power unit failure\/i\.test\(event\)/);
  assert.match(read('src/app/features/live-race.feature.ts'), /\(prior\.engineWearPercent \?\? 0\) \+ \(0\.2 \+/);
});

test('race-control calls are only about your cars and come once per neutralisation', () => {
  assert.match(read('src/app/features/live-race.feature.ts'), /entry\.fantasy && entry\.status !== 'DNF' && entry\.damage\?\.some/);
  assert.match(read('src/app/features/race-finish.feature.ts'), /this\.liveRaceLap - Number\(handledLap\) <= 3/);
});

test('text glitches are fixed', () => {
  const app = require('./helpers/component-source.cjs').readComponentSource('src/app/app.component.ts');
  assert.match(app, /Math\.round\(car\.tyreConditionPercent\)/);
  assert.doesNotMatch(app, /consider \$\{best\.title\.toLowerCase\(\)\}/);
  assert.match(read('src/app/features/paddock-relationships.feature.ts'), /\/grand prix\$\/i\.test\(race\.name\)/);
  assert.match(read('src/app/features/race-finish.feature.ts'), /commitRace\(this: AppComponent, completed: Race\): void \{\n    this\.calendarAdvanceNotice = '';/);
});

test('the live race keeps cars in order in dirty air and narrates no phantom punctures for rivals', () => {
  const live = read('src/app/features/live-race.feature.ts');
  assert.match(live, /this\.holdPositionsInDirtyAir\(updated, previous\.entries, liveCircuit\.overtaking/);
  assert.match(live, /\(random\(\) < punctureRisk \|\| cutTyre \|\| burst\);/, 'the same puncture risk for every car');
  assert.match(live, /const rainActive = wet > raceWeather\.SLICKS_WORK/, 'rain only while the track is wet');
  assert.match(live, /const pitCycle = /);
  assert.match(read('src/app/features/race-simulation.feature.ts'), /completed\.overtakes = 0;/);
});
