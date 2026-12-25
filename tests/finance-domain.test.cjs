const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('./helpers/load-ts.cjs');

const finance = loadTs('src/app/domain/finance.ts');
const component = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));

// Original component expressions, kept verbatim as reference oracles.
const old = {
  operating: (rating) => Math.round(1_350_000 * (1 - Math.max(0, rating - 60) * 0.003)),
  merch: (c) => Math.round((25000 + c.fanPopularity * 1800 + c.sponsorBrandImage * 700 + c.merchandiseLevel * 95000 + c.appeal * 1200) * (0.85 + c.teamReputation / 300)),
  baseSum: (deals) => deals.reduce((sum, deal) => sum + deal.basePayment, 0),
  projectedSponsor: (deals) => deals.reduce((sum, deal) => sum + Math.max(0, Math.round(deal.basePayment || 0)), 0),
  bonusSum: (deals) => deals.reduce((sum, deal) => sum + deal.performanceBonus, 0),
  staffPerRace: (staff, n) => Math.round(staff.annualSalary / n * (staff.racesRemaining <= 0 ? 1.25 : 1)),
  academy: (roster) => roster.filter((d) => d.rating < d.potential).length * 100_000,
  perRace: (annual, n) => Math.round(annual / Math.max(1, n)),
  renewal: (annual) => Math.round(annual * 0.15),
  buyout: (d, n) => d.currentTeam === 'Free Agent' || d.racesRemaining <= n ? 0 : Math.round(d.annualSalary * 0.35 / 10_000) * 10_000,
};
const seasons = [1, 10, 20, 22, 24];
const salaries = [0, 1, 999_999, 2_500_000, 3_500_000, 8_500_000, 14_000_000, 14_000_001];

test('operating cost matches the original and gets cheaper with a better sporting director', () => {
  for (let r = 0; r <= 100; r++) assert.equal(finance.operatingCostPerRace(r), old.operating(r), `rating ${r}`);
  assert.equal(finance.operatingCostPerRace(60), 1_350_000);
  assert.equal(finance.operatingCostPerRace(30), 1_350_000, 'no penalty below 60');
  assert.ok(finance.operatingCostPerRace(90) < finance.operatingCostPerRace(70));
});

test('merchandise revenue matches the original and grows with every input', () => {
  const base = { fanPopularity: 40, sponsorBrandImage: 30, merchandiseLevel: 2, appeal: 50, teamReputation: 60 };
  for (const fanPopularity of [0, 40, 100])
    for (const merchandiseLevel of [0, 2, 5])
      for (const teamReputation of [0, 60, 100]) {
        const c = { ...base, fanPopularity, merchandiseLevel, teamReputation };
        assert.equal(finance.merchandiseRevenue(c), old.merch(c), JSON.stringify(c));
      }
  const rev = finance.merchandiseRevenue(base);
  for (const key of Object.keys(base)) assert.ok(finance.merchandiseRevenue({ ...base, [key]: base[key] + 10 }) > rev, key);
});

test('per-race spreading matches the original for every season length', () => {
  for (const n of seasons) for (const s of salaries) {
    assert.equal(finance.salaryPerRace(s, n), old.perRace(s, n), `${s}/${n}`);
    for (const racesRemaining of [-1, 0, 1, 12]) {
      const staff = { annualSalary: s, racesRemaining };
      assert.equal(finance.staffSalaryPerRace(staff, n), old.staffPerRace(staff, n), `${s}/${n}/${racesRemaining}`);
    }
  }
});

test('expired staff are paid a 25% per-race premium', () => {
  const normal = finance.staffSalaryPerRace({ annualSalary: 2_200_000, racesRemaining: 5 }, 22);
  const expired = finance.staffSalaryPerRace({ annualSalary: 2_200_000, racesRemaining: 0 }, 22);
  assert.equal(normal, 100_000);
  assert.equal(expired, 125_000);
});

test('a season with zero races no longer divides by zero (deliberate hardening)', () => {
  assert.ok(Number.isFinite(finance.staffSalaryPerRace({ annualSalary: 2_000_000, racesRemaining: 3 }, 0)));
  assert.equal(finance.salaryPerRace(2_000_000, 0), 2_000_000);
  assert.equal(old.staffPerRace({ annualSalary: 2_000_000, racesRemaining: 3 }, 0), Infinity); // what the old code did
});

test('sponsor totals match the originals, and the two base-payment totals differ only on bad data', () => {
  const clean = [{ basePayment: 2_000_000, performanceBonus: 500_000 }, { basePayment: 750_000, performanceBonus: 0 }];
  const dirty = [{ basePayment: 1_000_000.6, performanceBonus: 1 }, { basePayment: -50_000, performanceBonus: 2 }, { basePayment: NaN, performanceBonus: 3 }];
  for (const deals of [[], clean, dirty]) {
    assert.deepEqual(Object.is(finance.totalBasePayments(deals), old.baseSum(deals)) || (Number.isNaN(finance.totalBasePayments(deals)) && Number.isNaN(old.baseSum(deals))), true);
    assert.equal(finance.projectedGuaranteedSponsorship(deals), old.projectedSponsor(deals));
    assert.equal(finance.totalPerformanceBonuses(deals), old.bonusSum(deals));
  }
  assert.equal(finance.totalBasePayments(clean), finance.projectedGuaranteedSponsorship(clean));
  assert.equal(finance.projectedGuaranteedSponsorship(dirty), 1_000_001, 'negative and NaN payments are ignored in the projection');
  assert.ok(Number.isNaN(finance.totalBasePayments(dirty)), 'the screen total still propagates NaN, as before');
});

test('academy programme cost counts only juniors who can still improve', () => {
  const roster = [{ rating: 60, potential: 80 }, { rating: 80, potential: 80 }, { rating: 85, potential: 80 }, { rating: 70, potential: 71 }];
  assert.equal(finance.academyProgrammeCost(roster), old.academy(roster));
  assert.equal(finance.academyProgrammeCost(roster), 200_000);
  assert.equal(finance.academyProgrammeCost([]), 0);
});

test('renewal costs 15% of salary; buyouts cost 35% except for free agents and expiring deals', () => {
  for (const s of salaries) assert.equal(finance.contractRenewalCost(s), old.renewal(s), `${s}`);
  for (const n of seasons) for (const s of salaries) for (const racesRemaining of [0, n, n + 1, n * 2, n * 3]) for (const currentTeam of ['Free Agent', 'Scuderia X']) {
    const d = { currentTeam, racesRemaining, annualSalary: s };
    assert.equal(finance.driverMarketBuyout(d, n), old.buyout(d, n), JSON.stringify([d, n]));
  }
  assert.equal(finance.driverMarketBuyout({ currentTeam: 'Free Agent', racesRemaining: 99, annualSalary: 9_000_000 }, 22), 0);
  assert.equal(finance.driverMarketBuyout({ currentTeam: 'A', racesRemaining: 22, annualSalary: 9_000_000 }, 22), 0, 'contract ends this season');
  assert.equal(finance.driverMarketBuyout({ currentTeam: 'A', racesRemaining: 23, annualSalary: 9_000_000 }, 22), 3_150_000);
});

test('net change is income minus expenses and the prize floor is fixed', () => {
  assert.equal(finance.netChange(5_000_000, 3_200_000), 1_800_000);
  assert.equal(finance.netChange(1, 2), -1);
  assert.equal(finance.PRIZE_FLOOR_PER_RACE, 2_150_000);
});

test('the component delegates to the finance module instead of re-implementing the rules', () => {
  assert.match(component, /import \* as finance from '\.\.\/domain\/finance'/);
  assert.match(component, /driverMarketBuyout\(driver: CareerMarketDriver\): number \{ return finance\.driverMarketBuyout\(driver,this\.seasonRaceCount\); \}/);
  assert.doesNotMatch(component, /annualSalary \* 0\.35/);
  assert.doesNotMatch(component, /1_350_000/, 'the operating-cost base must live only in domain/finance.ts');
  assert.match(component, /const operatingCost = finance\.operatingCostPerRace\(sportingRating\);/, 'race settlement and next-race projection must share one rule');
  assert.doesNotMatch(component, /annualSalary\s*\/\s*Math\.max\(1,\s*this\.seasonRaceCount\)/, 'per-race salary spreading must go through finance.salaryPerRace');
});

test('projected payroll and actual payroll settlement spread salaries through the same function', () => {
  // Each of these used to carry its own copy of "annual / races", so the outlook could drift from what is charged.
  assert.match(component, /finance\.salaryPerRace\(scout\.annualSalary,this\.seasonRaceCount\)/g);
  assert.ok((component.match(/finance\.salaryPerRace\(/g) || []).length >= 6, 'driver, commercial and scout paths (projection and settlement) should all use it');
  assert.match(component, /finance\.salaryPerRace\(specialist\.annualSalary,this\.seasonRaceCount\)/);
  assert.match(component, /const salary = finance\.salaryPerRace\(contract\.annualSalary,this\.seasonRaceCount\);/);
});
