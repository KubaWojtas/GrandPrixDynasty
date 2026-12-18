const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const licence = loadTs('src/app/domain/super-licence.ts');
const component = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));

// Original component formulas, kept verbatim as a reference oracle.
const oldProspect = (p) => Math.max(0, Math.min(60, Math.round(p.rating * .38 + p.potential * .08 + Math.max(0, p.age - 18) * 1.5 + 5)));
const oldReserve = (r) => { const experience = r.experience ?? r.academySeasons * 3; return Math.max(0, Math.min(60, Math.round(r.rating * .38 + r.potential * .08 + Math.max(0, r.age - 18) * 1.5 + experience * 1.2 + (r.practiceSessions ?? 0) * 2.5 + 5))); };
const oldHas = (r) => r.age >= 18 && oldReserve(r) >= 40;

function* grid() {
  for (const age of [16, 17, 18, 19, 22, 30])
    for (const rating of [30, 55, 70, 85, 99])
      for (const potential of [40, 70, 95])
        for (const academySeasons of [0, 2, 5])
          for (const experience of [undefined, 0, 4, 12])
            for (const practiceSessions of [undefined, 0, 3, 8])
              yield { age, rating, potential, academySeasons, experience, practiceSessions };
}

test('extracted licence maths matches the original component formulas across a wide input grid', () => {
  let n = 0;
  for (const r of grid()) {
    assert.equal(licence.reserveLicencePoints(r), oldReserve(r), JSON.stringify(r));
    assert.equal(licence.prospectLicencePoints(r), oldProspect(r), JSON.stringify(r));
    assert.equal(licence.hasSuperLicence(r), oldHas(r), JSON.stringify(r));
    n++;
  }
  assert.ok(n > 2000);
});

test('under-18 drivers are never eligible, however many points they have', () => {
  const prodigy = { age: 17, rating: 99, potential: 99, experience: 20, practiceSessions: 20 };
  assert.equal(licence.reserveLicencePoints(prodigy), 60);
  assert.equal(licence.hasSuperLicence(prodigy), false);
  assert.equal(licence.licenceEligibilityLabel(prodigy), 'Age 17 · minimum age 18');
});

test('eligibility flips exactly at 40 points', () => {
  const base = { age: 18, potential: 0, experience: 0, practiceSessions: 0 };
  // points = round(rating*.38 + 5): rating 92 -> 39.96 -> 40, rating 91 -> 39.58 -> 40, rating 90 -> 39.2 -> 39
  assert.equal(licence.reserveLicencePoints({ ...base, rating: 90 }), 39);
  assert.equal(licence.hasSuperLicence({ ...base, rating: 90 }), false);
  assert.equal(licence.licenceEligibilityLabel({ ...base, rating: 90 }), 'Super Licence 39/40');
  assert.equal(licence.reserveLicencePoints({ ...base, rating: 91 }), 40);
  assert.equal(licence.hasSuperLicence({ ...base, rating: 91 }), true);
  assert.equal(licence.licenceEligibilityLabel({ ...base, rating: 91 }), 'Eligible · 40 licence points');
});

test('practice sessions and experience can lift a borderline reserve over the threshold', () => {
  const rookie = { age: 19, rating: 80, potential: 80, experience: 0, practiceSessions: 0 };
  const seasoned = { ...rookie, experience: 4, practiceSessions: 3 };
  assert.ok(licence.reserveLicencePoints(seasoned) > licence.reserveLicencePoints(rookie));
});

test('points are always clamped to 0..60 and a missing academySeasons does not produce NaN', () => {
  assert.equal(licence.reserveLicencePoints({ age: 40, rating: 100, potential: 100, experience: 99, practiceSessions: 99 }), 60);
  assert.equal(licence.reserveLicencePoints({ age: 18, rating: 0, potential: 0, experience: 0 }), 5);
  assert.ok(Number.isFinite(licence.reserveLicencePoints({ age: 20, rating: 60, potential: 60 })));
});

test('the component delegates to the domain module instead of re-implementing the rule', () => {
  assert.match(component, /from '\.\.?\/domain\/super-licence'/);
  assert.match(component, /reserveHasSuperLicence\(reserve:AcademyDriver\):boolean \{ return hasSuperLicence\(reserve\); \}/);
  assert.doesNotMatch(component, /reserve\.age>=18&&this\.reserveSuperLicencePoints/);
});
