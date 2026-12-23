const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());

test('alternative race projection evolves rival pit windows with remaining distance and stop count', () => {
  assert.match(source, /Evolve a simple rival pit-window scenario lap by lap/);
  assert.match(source, /this\.strategyLapsRemaining - offset >= 3/);
  assert.match(source, /\(entry\.pitStops \?\? 0\) < 2/);
});

test('strategy comparison explains rival pit windows and rejoin traffic', () => {
  assert.match(source, /likely rival pit windows and rejoin traffic/);
  assert.match(source, /not a guaranteed finishing-position forecast/);
});
