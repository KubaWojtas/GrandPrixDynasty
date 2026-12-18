const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const component = require('./helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
const start = component.indexOf('  load(): void {');
const loadBody = component.slice(start, component.indexOf('\n  }\n', start) + 4);

// The order in which load() restores state. Later steps read what earlier steps restored, so this order matters.
const EXPECTED_STEPS = [
  'restoreConstructorLineups', 'restoreDriverMarketAndScouting', 'restoreAcademyAndReserves', 'restoreStaffState',
  'restoreCareerIdentity', 'restoreFacilityProjects', 'restoreCareerHistory', 'restoreMediaAndBrand', 'restoreSponsorState',
  'restorePoliticsAndFinances', 'restoreFacilityConditionAndHiddenStaff', 'restoreDriverCareerProfiles', 'restoreCarDevelopment',
  'restoreContractsAndSponsorOffers', 'restoreBoardAndManagerContract', 'restoreOwnershipAndInvestors', 'restoreManagerJobMarket',
  'restoreDriverRelationsAndMorale', 'restoreSponsorMarketAndActivity', 'restoreCommercialStaff', 'restoreCommercialDirector',
  'refreshOffersAfterLoad', 'restoreGameModeAndSummaries', 'restoreRaceState', 'restoreSubstitutionHealthAndTraining',
  'restoreCalendarAndMail', 'restoreQualifyingAndDraft', 'restoreRegulations', 'migrateLoadedSave',
];

test('load() is a short list of named steps instead of one long block', () => {
  assert.ok(loadBody.length < 8000, `load() is ${loadBody.length} characters`);
  const steps = [...loadBody.matchAll(/this\.((?:restore|refresh|migrate)\w+)\(/g)].map(match => match[1]);
  assert.deepEqual(steps, EXPECTED_STEPS);
});

test('each load step is defined once, takes the parsed save and is called only from load()', () => {
  for (const step of EXPECTED_STEPS.filter(name => name !== 'restoreConstructorLineups')) {
    assert.equal((component.match(new RegExp(`\\n  ${step}\\(`, 'g')) ?? []).length, 1, `${step} should be defined once`);
    assert.equal((component.match(new RegExp(`this\\.${step}\\(`, 'g')) ?? []).length, 1, `${step} should be called once`);
  }
});

test('load() still recovers a damaged save before restoring anything and saves once at the end', () => {
  assert.match(loadBody, /saveLoad\.recoverSave\(localStorage\)/);
  assert.ok(loadBody.indexOf('recoverSave') < loadBody.indexOf('restoreDriverMarketAndScouting'));
  assert.ok(loadBody.indexOf('migrateLoadedSave') < loadBody.indexOf('this.save();'));
  assert.equal((loadBody.match(/this\.save\(\);/g) ?? []).length, 1);
  assert.match(loadBody, /catch \{ this\.completedRaces = \[\]; \}/);
  assert.match(loadBody, /if \(Array\.isArray\(parsed\)\) this\.completedRaces = parsed as Race\[\];/);
});
