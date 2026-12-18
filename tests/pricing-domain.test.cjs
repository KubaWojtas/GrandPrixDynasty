const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const pricing = loadTs('src/app/domain/pricing.ts');
const component = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));

// Original component expressions, kept verbatim as reference oracles.
const old = {
  marketSalary: (rating) => rating >= 92 ? 14_000_000 : rating >= 89 ? 11_000_000 : rating >= 86 ? 8_500_000 : rating >= 83 ? 6_500_000 : rating >= 80 ? 5_000_000 : rating >= 76 ? 3_500_000 : 2_500_000,
  academyRecruitmentCost: (p) => Math.round((350_000 + Math.max(0, p.rating - 60) * 32_500) / 10_000) * 10_000,
  rivalAcademyRecruitmentCost: (p) => Math.round((500000 + Math.max(0, p.rating - 55) * 42000 + Math.max(0, p.potential - 75) * 18000) / 10000) * 10000,
  driverScoutCost: (level) => level === 'full' ? 250_000 : 100_000,
  staffAmbitionCost: (role) => role === 'technicalDirector' ? 400_000 : role === 'raceEngineer' ? 250_000 : 200_000,
  sponsorActivationCost: (kind) => ({ social: 25000, hospitality: 100000, appearance: 60000 })[kind],
  sponsorClauseLabel: (c) => c === 'podium' ? 'Podium finish' : c === 'top5' ? 'Top-five finish' : 'Points finish',
  agentCost: (a, choice) => { if (!a) return 0; return choice === 'salary' ? Math.max(150000, a.annualSupport * 1.5) : choice === 'development' ? 250000 : choice === 'reserve-seat' ? 150000 : 100000; },
  staffProtegeSalary: (p) => Math.round((1_000_000 + Math.max(0, p.rating - 60) * 75_000) / 100_000) * 100_000,
  rivalStaffSalary: (t) => Math.round(t.annualSalary / 100_000) * 100_000,
  constructorPreviewBudget: (t) => t.rating >= 92 ? 220_000_000 : t.rating >= 89 ? 190_000_000 : t.rating >= 85 ? 160_000_000 : t.rating >= 81 ? 135_000_000 : 115_000_000,
  staffFeeA: (s) => Math.round(s * 0.10),
  staffFeeB: (s) => Math.round(s * .10),
};
const ratings = Array.from({ length: 121 }, (_, i) => i); // 0..120 covers every tier edge and beyond

test('salary tiers match the original table at every rating, including each tier boundary', () => {
  for (const r of ratings) assert.equal(pricing.salaryForRating(r), old.marketSalary(r), `rating ${r}`);
  const edges = [[75, 2_500_000], [76, 3_500_000], [79, 3_500_000], [80, 5_000_000], [82, 5_000_000], [83, 6_500_000], [85, 6_500_000], [86, 8_500_000], [88, 8_500_000], [89, 11_000_000], [91, 11_000_000], [92, 14_000_000]];
  for (const [rating, salary] of edges) assert.equal(pricing.salaryForRating(rating), salary, `rating ${rating}`);
});

test('salary is monotonic: a higher rating never earns less', () => {
  for (let r = 1; r <= 120; r++) assert.ok(pricing.salaryForRating(r) >= pricing.salaryForRating(r - 1), `rating ${r}`);
});

test('recruitment, scouting and staff costs match the original formulas', () => {
  for (const rating of ratings) {
    assert.equal(pricing.academyRecruitmentCost({ rating }), old.academyRecruitmentCost({ rating }), `academy ${rating}`);
    assert.equal(pricing.staffProtegeSalary({ rating }), old.staffProtegeSalary({ rating }), `protege ${rating}`);
    assert.equal(pricing.constructorPreviewBudget({ rating }), old.constructorPreviewBudget({ rating }), `budget ${rating}`);
    for (const potential of [0, 60, 75, 76, 90, 120]) {
      const p = { rating, potential };
      assert.equal(pricing.rivalAcademyRecruitmentCost(p), old.rivalAcademyRecruitmentCost(p), JSON.stringify(p));
    }
  }
  for (const level of ['quick', 'full']) assert.equal(pricing.driverScoutCost(level), old.driverScoutCost(level));
  for (const role of ['technicalDirector', 'raceEngineer', 'sportingDirector']) assert.equal(pricing.staffAmbitionCost(role), old.staffAmbitionCost(role));
  for (const kind of ['social', 'hospitality', 'appearance']) assert.equal(pricing.sponsorActivationCost(kind), old.sponsorActivationCost(kind));
  for (const c of ['podium', 'top5', 'points']) assert.equal(pricing.sponsorClauseLabel(c), old.sponsorClauseLabel(c));
});

test('hire, renew and retain fees are 10% of annual salary and the two old spellings agree', () => {
  for (const salary of [0, 1, 4, 5, 6, 95_000, 250_000, 1_234_567, 3_500_000, 14_000_000]) {
    assert.equal(pricing.staffFee(salary), old.staffFeeA(salary), `salary ${salary}`);
    assert.equal(old.staffFeeA(salary), old.staffFeeB(salary));
  }
  assert.equal(pricing.staffFee(2_000_000), 200_000);
});

test('agent negotiation cost: free without an agent, salary demand scales with agent support', () => {
  const choices = ['reserve-seat', 'f1-pathway', 'development', 'salary'];
  for (const choice of choices) {
    assert.equal(pricing.academyAgentNegotiationCost(undefined, choice), 0);
    for (const annualSupport of [0, 50_000, 100_000, 100_001, 400_000]) {
      const agent = { annualSupport };
      assert.equal(pricing.academyAgentNegotiationCost(agent, choice), old.agentCost(agent, choice), `${choice} ${annualSupport}`);
    }
  }
  assert.equal(pricing.academyAgentNegotiationCost({ annualSupport: 0 }, 'salary'), 150_000); // floor
  assert.equal(pricing.academyAgentNegotiationCost({ annualSupport: 400_000 }, 'salary'), 600_000);
});

test('rival staff salaries round to the nearest 100k', () => {
  for (const annualSalary of [0, 49_999, 50_000, 149_999, 150_000, 1_234_567]) {
    assert.equal(pricing.rivalStaffSalary({ annualSalary }), old.rivalStaffSalary({ annualSalary }));
  }
});

test('the component has a single salary table: it no longer duplicates the tier values', () => {
  assert.match(component, /from '\.\/domain\/pricing'/);
  assert.doesNotMatch(component, /rating\s*>=\s*92\s*\?\s*14_000_000/, 'the driver salary tier table must live only in domain/pricing.ts');
  assert.match(component, /marketSalary\(rating: number\): number \{ return pricing\.salaryForRating\(rating\); \}/);
  assert.match(component, /initialDriverSalary\(driver: FantasyAsset\): number \{ return pricing\.salaryForRating\(driver\.rating\); \}/);
});
