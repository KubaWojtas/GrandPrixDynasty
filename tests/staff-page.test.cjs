// The Staff page: decisions on top, three tabs, and every action the old staff panel had.
const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { newCareer } = require('./helpers/real-game.cjs');
const html = appTemplate();
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');
const start = html.indexOf('<section class="staff-page staff-management-panel"');
const page = html.slice(start, html.indexOf('\n        </section>', start));

test('the page opens on your staff and has three tabs', () => {
  const game = newCareer('Williams', 5);
  game.navigateDock('team', 'staff');
  assert.equal(game.careerHqTab, 'staff');
  assert.equal(game.staffTab, 'staff');
  for (const tab of ['staff', 'hire', 'commercial']) assert.ok(page.includes(`*ngIf="staffTab === '${tab}'"`), tab);
});

test('decisions sit above the staff and keep the class Home and the dock scroll to', () => {
  assert.ok(start > 0);
  assert.ok(page.indexOf('department-dispute-panel') < page.indexOf('class="staff-jobs"'));
  assert.ok(page.indexOf('respondToStaffCareerMove') < page.indexOf('class="staff-jobs"'));
});

test('every role shows up, filled or empty', () => {
  const game = newCareer('Williams', 5);
  assert.equal(game.staffRoleCards.length, 8);
  assert.match(page, /\*ngFor="let role of staffRoleCards"/);
  assert.match(page, /<ng-template #vacantRole>/);
});

test('every action of the old staff panel is still here', () => {
  for (const call of ["respondToStaffCareerMove(move.id,'match')", "respondToStaffCareerMove(move.id,'persuade')", "respondToStaffCareerMove(move.id,'release')",
    "resolveDepartmentDispute('aero')", "resolveDepartmentDispute('reliability')", "resolveDepartmentDispute('balanced')",
    'renewStaffContract(person)', "resolveStaffPolitics(role.key,'back')", "resolveStaffPolitics(role.key,'challenge')", "resolveStaffAmbition(role.key,'support')",
    "resolveStaffAmbition(role.key,'decline')", 'reviewStaffPerformance(role.key)', 'trainStaff(role.key)', 'renewLongTermStaffContract(role.key,2)', 'renewLongTermStaffContract(role.key,3)',
    'trainStaffProtege(protege.id)', 'promoteStaffProtege(protege.id)', 'commissionStaffScoutReport(candidate)', 'negotiateStaffHire(candidate)',
    'setRivalStaffOfferSalary(target.id,$event)', 'setRivalStaffSigningBonus(target.id,$event)', 'setRivalStaffOfferYears(target.id,$event)', 'approachRivalStaff(target.id)',
    'challengeRivalStaffRetention(target.id)', 'acceptRivalStaffRetention(target.id)', 'walkAwayFromRivalStaff(target.id)', 'acceptRivalStaffCounter(target.id)', 'counterRivalStaffOffer(target.id)',
    'setCommercialDepartmentStructure($event)', 'retainCommercialStaff(role.key)', 'declineCommercialStaffRivalOffer(role.key)', 'acceptCommercialStaffRivalOffer(role.key)',
    'reviewCommercialStaff(role.key)', 'renewCommercialStaff(role.key)', 'releaseCommercialStaff(role.key)', 'developCommercialStaff(role.key)', 'promoteCommercialStaff(role.key)',
    'setCommercialStaffSuccessor(role.key,$event)', 'hireCommercialSpecialist(candidate)', 'setCommercialDecisionAuthority(domain,$event)', 'overruleCommercialDirector(domain)',
    'coachCommercialDirector()', 'replaceCommercialDirector()', 'confirmInterimCommercialDirector()', 'reviewCommercialDirectorContract()', 'offerCommercialDirectorRaise()',
    'renewCommercialDirectorContract()', "negotiateCommercialDirectorTarget('conservative')", "negotiateCommercialDirectorTarget('balanced')", "negotiateCommercialDirectorTarget('stretch')",
    "setCommercialDirectorTerminationClause('standard')", "setCommercialDirectorTerminationClause('protected')", "setCommercialDirectorTerminationClause('flexible')",
    'terminateCommercialDirectorContract()', 'requestCommercialBoardRenegotiation()', 'acceptCommercialBoardDemand()', 'refuseCommercialBoardDemand()',
    'reviewCommercialExecutiveRelationship()', "resolveCommercialExecutiveConflict('support-director')", "resolveCommercialExecutiveConflict('side-board')",
    "resolveCommercialExecutiveConflict('mediate')", "respondCommercialDirectorOffer('retain')", "respondCommercialDirectorOffer('decline')", "respondCommercialDirectorOffer('accept')",
    "resolveCommercialBoardDemand('repair')", "resolveCommercialBoardDemand('replace')", 'setCommercialExecutiveSuccessionPlan(role)', 'setCommercialExecutiveSuccessionPlan(null)',
    'appointInternalCommercialSuccessor(role)', 'appointInterimCommercialLead(role)', 'recruitCommercialSuccessor(candidate)'])
    assert.ok(page.includes(call), call);
});

test('the old staff panel is gone and the page uses the shared look', () => {
  assert.doesNotMatch(html, /class="panel staff-management-panel"/);
  assert.doesNotMatch(page, /class="(?:primary|secondary)-btn/);
  assert.match(page, /class="ui-card/);
  const styles = css.slice(css.lastIndexOf('/* Staff */', css.indexOf('/* Dock: readable labels')), css.indexOf('/* Dock: readable labels'));
  for (const [, size] of styles.matchAll(/font:[^;}]*?(?<!\d)(\d+)px/g)) assert.ok(Number(size) >= 13, size);
});
