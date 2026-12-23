const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

test('next-race outlook includes guaranteed sponsorship and the live merchandise formula', () => {
  assert.match(app, /get projectedNextRaceGuaranteedSponsorship\(\): number \{ return finance\.projectedGuaranteedSponsorship\(this\.sponsorContracts\)/);
  assert.match(app, /get projectedNextRaceMerchandiseRevenue\(\): number \{ return finance\.merchandiseRevenue\(\{fanPopularity:this\.commercialFanPopularity,sponsorBrandImage:this\.careerSponsorBrandImage,merchandiseLevel:this\.commercialMerchandiseLevel,appeal:this\.commercialAppeal,teamReputation:this\.teamReputation\}\); \}/);
  assert.match(app, /get projectedNextRaceKnownIncome\(\): number \{ return this\.projectedNextRacePrizeFloor\+this\.projectedNextRaceGuaranteedSponsorship\+this\.projectedNextRaceMerchandiseRevenue; \}/);
  assert.match(app, /get projectedNextRaceNet\(\): number \{ return finance\.netChange\(this\.projectedNextRaceKnownIncome,this\.projectedNextRaceKnownCosts\); \}/);
  assert.match(app, /Money in: at least €\{\{ projectedNextRacePrizeFloor/);
  assert.match(app, /Bonuses, championship money, new signings, extra tests, replacement parts and accidents aren't in it/);
});

test('development prices rise per level and rivals pay the same prices', () => {
  const design = require('./helpers/load-ts.cjs').loadTs('src/app/domain/car-design.ts');
  for (const [key, costs] of Object.entries(design.LEVEL_COSTS)) {
    assert.equal(costs.length, design.MAX_LEVEL, key);
    assert.ok(costs.every((cost, level) => level === 0 || cost > costs[level - 1]), key);
  }
  assert.match(app, /carDesign\.LEVEL_COSTS\[key\]/);
  const total = Object.values(design.LEVEL_COSTS).flat().reduce((sum, cost) => sum + cost, 0);
  assert.ok(total > design.COST_CAP * 2, 'nobody can buy everything in one season');
});

test('economy stress lab runs as part of the career validation command', () => {
  assert.match(pkg.scripts['test:career'], /economy-development-balance-lab\.cjs/);
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/economy-development-balance-lab.cjs')], { encoding: 'utf8' });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /Career economy & development balance lab: PASS/);
});
