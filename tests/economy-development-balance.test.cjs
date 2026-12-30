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

test('nobody can buy every part twice in one season, and rivals pay the same prices', () => {
  const { loadTs } = require('./helpers/load-ts.cjs');
  const { CAR_PARTS } = loadTs('src/app/domain/car-parts.ts'), { COST_CAP } = loadTs('src/app/domain/car-design.ts');
  assert.ok(CAR_PARTS.reduce((sum, part) => sum + part.cost, 0) > COST_CAP);
  assert.match(app, /const plan = carParts\.planParts\(/);
  assert.match(app, /cost = carParts\.partPrice\(choice\)/);
});

test('economy stress lab runs as part of the career validation command', () => {
  assert.match(pkg.scripts['test:career'], /economy-development-balance-lab\.cjs/);
  const result = spawnSync(process.execPath, [path.join(root, 'scripts/economy-development-balance-lab.cjs')], { encoding: 'utf8' });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  assert.match(result.stdout, /Career economy & development balance lab: PASS/);
});
