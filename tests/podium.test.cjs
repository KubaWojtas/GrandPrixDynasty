const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadTs } = require('./helpers/load-ts.cjs');
const { podiumStory } = loadTs('src/app/domain/podium.ts');
const { radioLine } = loadTs('src/app/domain/race-commentary.ts');

const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
const car = (name, position, fantasy = true, status = 'Finished') => ({ name, team: fantasy ? 'Williams' : 'Ferrari', position, points: status === 'DNF' ? 0 : POINTS[position - 1] ?? 0, status, fantasy });
const story = (...cars) => podiumStory('Monaco Grand Prix', [car('Rival', 4, false), ...cars]);

test('the podium headline matches what your cars achieved', () => {
  const cases = [
    [[car('Albon', 2), car('Sainz', 1)], 'win', 'One-two for Williams!', 'Sainz', 'win'],
    [[car('Albon', 1), car('Sainz', 9)], 'win', 'Albon wins the race!', 'Albon', 'win'],
    [[car('Albon', 2), car('Sainz', 3)], 'podium', 'Double podium for Williams!', 'Albon', 'podium'],
    [[car('Albon', 12), car('Sainz', 3)], 'podium', 'Sainz is on the podium!', 'Sainz', 'podium'],
    [[car('Albon', 6), car('Sainz', 10)], 'points', 'Both cars in the points', 'Albon', 'points'],
    [[car('Albon', 11), car('Sainz', 10)], 'points', 'Sainz brings home points', 'Sainz', 'points'],
    [[car('Albon', 11), car('Sainz', 14)], 'quiet', 'No points this time', 'Albon', 'no-points'],
    [[car('Albon', 21, true, 'DNF'), car('Sainz', 22, true, 'DNF')], 'quiet', 'Neither car reached the finish', 'Albon', 'retire'],
  ];
  for (const [cars, tone, headline, speaker, moment] of cases) {
    const result = story(...cars);
    assert.deepEqual([result.tone, result.headline, result.speaker], [tone, headline, speaker]);
    assert.equal(result.quote, radioLine(speaker, moment, 'Monaco Grand Prix'));
  }
});

test('a retired car is never celebrated, even in a race with few finishers', () => {
  const result = story(car('Albon', 2, true, 'DNF'), car('Sainz', 8));
  assert.equal(result.tone, 'points');
  assert.equal(result.speaker, 'Sainz');
  assert.equal(result.detail, 'Sainz P8 · Albon did not finish');
});

test('without your own cars in the results there is no story', () => {
  assert.equal(story(), null);
});

test('the podium links to the debrief and closes with Escape', () => {
  const html = appTemplate();
  const app = require('./helpers/component-source.cjs').readComponentSource('src/app/app.component.ts');
  assert.match(html, /\(click\)="openRaceDebrief\(\)">Debrief/);
  assert.match(app, /event\.key === 'Escape' && this\.showRaceSummary\) \{\s+event\.preventDefault\(\);\s+this\.dismissRaceSummary\(\);/);
});

test('gaps follow the final order after race decisions changed it', () => {
  const { refreshGaps } = loadTs('src/app/domain/classification.ts');
  const row = (name, gap, status = 'Finished') => ({ name, gap, status });
  const ordered = [row('Sainz', '+10.470s'), row('Verstappen', '1:18:56.503'), row('Untimed', '+9.000s'), row('Albon', '+1.000s', 'DNF')];
  refreshGaps(ordered, result => ({ Sainz: 100, Verstappen: 102.5, Albon: 50 })[result.name], seconds => `time ${seconds}`);
  assert.deepEqual(ordered.map(result => result.gap), ['time 100', '+2.500s', '+9.000s', 'DNF']);
});
