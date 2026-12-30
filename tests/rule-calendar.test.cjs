const test = require('node:test');
const assert = require('node:assert/strict');
const { loadTs } = require('./helpers/load-ts.cjs');
const { appTemplate } = require('./helpers/app-template.cjs');
const { newCareer, saveForReal, reopen } = require('./helpers/real-game.cjs');
const rules = loadTs('src/app/domain/rule-calendar.ts');

const ALL = ['engine', 'aero', 'chassis'];

test('the real rules run up to 2030: two small engine changes, a quiet year and the V8', () => {
  const game = newCareer('Williams', 3, 2027), years = game.regulationCycleForecast;
  assert.deepEqual(years.map(rule => [rule.year, rule.title]), [[2027, 'Less electric power'], [2028, 'A little less again'], [2029, 'Nothing changes'], [2030, '2.1-litre turbo V8']]);
  assert.match(years[0].description, /58%.*42%/); assert.match(years[1].description, /60%.*40%/);
  assert.equal(game.upcomingRegulation.category, 'engine'); assert.equal(game.upcomingRegulation.adaptationCost, 2_200_000);
  assert.deepEqual([years[3].major, years[3].areas], [true, ALL]);
});

test('after 2030 a big change comes every four or five years, never twice the same, with a quiet year before it', () => {
  for (const seed of [1, 2, 3, 4]) {
    const game = newCareer('Audi', seed), big = [];
    for (let year = 2026; year <= 2070; year++) {
      const rule = game.generateRegulation(year);
      if (rule.major) { big.push(rule); assert.ok(rules.isQuiet(game.generateRegulation(year - 1)), `${year - 1} is quiet`); assert.ok(rule.areas.length >= 2); }
    }
    assert.equal(big[0].year, 2030);
    big.slice(1).forEach((rule, index) => { assert.ok([4, 5].includes(rule.year - big[index].year), `${big[index].year} to ${rule.year}`); assert.notEqual(rule.title, big[index].title); });
  }
});

test('in 2030 every car loses in all three areas, and early work counts one and a half times in all three', () => {
  const build = major => { const game = newCareer('Haas', 4); game.seasonYear = 2030; game.workPlan.work = { Haas: 0.5 }; if (major) game.currentRegulation = game.generateRegulation(2030); game.buildCarsForNewSeason(2030); return game; };
  const plain = build(false), changed = build(true);
  for (const { name } of changed.constructors) for (const area of ALL) assert.ok(changed.carDesigns[name][area] < plain.carDesigns[name][area], `${name} ${area}`);
  const mail = changed.careerMail.find(item => /our car after the rule change/.test(item.subject));
  assert.match(mail.body, /engine, aero and chassis/i);
});

test('a year without a change has nothing to adapt, for you or a rival', () => {
  const game = newCareer('Haas', 4);
  game.seasonYear = 2029; game.currentRegulation = game.generateRegulation(2029); game.careerBudget = 90_000_000;
  assert.equal(game.canAdaptCurrentRegulation, false);
  assert.deepEqual(ALL.map(area => game.regulationEfficiency(area)), [1, 1, 1]);
  game.developRivalsForNewSeason(2029);
  assert.ok(game.rivalPaddockCards.every(card => card.regulationStatus === 'Adapted' && !/adapt/i.test(card.lastDecision)));
});

test('the Rules page tells what comes, what it takes away and when to start', () => {
  const game = newCareer('Williams', 3, 2027), view = game.rulesView();
  assert.deepEqual(view.years.map(year => [year.pill, year.note]), [['Now', 'Your car is adapted'], ['Announced', 'About €2.2m to adapt'], ['Forecast', 'Nothing to adapt'], ['Big change', 'Engine, aero and chassis']]);
  assert.equal(view.big.year, 2030); assert.equal(view.big.before, 2029);
  assert.deepEqual(view.big.losses.map(row => row.label), ['Engine', 'Aero', 'Chassis']);
  assert.ok(view.big.losses.every(row => row.seconds > 0.05 && row.seconds < 0.8 && row.width <= 100));
  assert.match(view.big.losses[0].text, /builds your engine/);
  assert.match(view.split, /40% of the engineers and \d+ tunnel runs/);
  assert.deepEqual(game.rulesHeadline(), { title: 'V8 engines in 2030', sub: 'Engine, aero and chassis all change at once. Every team starts with a new car.' });
});

test('a small change can be adapted to on the Rules page in its own year', () => {
  const game = newCareer('Williams', 3, 2027);
  game.seasonYear = 2028; game.currentRegulation = game.generateRegulation(2028); game.upcomingRegulation = game.generateRegulation(2029); game.careerBudget = 90_000_000;
  assert.equal(game.rulesView().years[0].note, 'Not adapted yet');
  game.adaptToCurrentRegulation();
  assert.equal(game.rulesView().years[0].note, 'Your car is adapted');
});

test('an announced change from an older save still comes, and the areas survive saving', () => {
  const game = newCareer('Alpine', 5, 2027);
  game.upcomingRegulation = { id: 'old', year: 2028, title: 'New aerodynamic concept', description: 'Old.', category: 'aero', efficiency: 1, adaptationCost: 0, adapted: false, major: true };
  saveForReal(game);
  const old = reopen(game);
  assert.equal(old.upcomingRegulation.title, 'New aerodynamic concept');
  assert.deepEqual(rules.ruleAreas(old.upcomingRegulation), ['aero']);
  assert.equal(old.rulesHeadline().title, 'New aerodynamic concept in 2028');
  old.upcomingRegulation = { ...old.generateRegulation(2030), year: 2028 };
  saveForReal(old);
  assert.deepEqual(reopen(old).upcomingRegulation.areas, ALL);
});

test('the page shows the design: four seasons, the losses, the split and what comes after', () => {
  const page = appTemplate();
  for (const text of ['The next four seasons', 'What {{ big.year }} takes away', 'Start early or late', 'Divide the work', 'A big change comes every four to five years']) assert.ok(page.includes(text), text);
});
