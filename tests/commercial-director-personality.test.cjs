const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Models persistent director personality and trust', () => {
  assert.match(source, /type CommercialDirectorStyle = 'ambitious'\|'cautious'\|'relationship-focused'\|'commercially-aggressive'/);
  assert.match(source, /commercialDirectorProfiles: Partial<Record<CommercialSpecialistRole,CommercialDirectorProfile>> = \{\}/);
  assert.match(source, /commercialDirectorProfiles:this\.commercialDirectorProfiles/);
  assert.match(source, /parsed\.commercialDirectorProfiles/);
  assert.match(source, /commercialDirectorStyleDescription\(\):string/);
});

test('Director personality changes the commercial outcome rather than being cosmetic', () => {
  assert.match(source, /profile\?\.style==='ambitious'\|\|profile\?\.style==='commercially-aggressive'/);
  assert.match(source, /profile\?\.style==='cautious'/);
  assert.match(source, /profile\?\.style==='relationship-focused'/);
  assert.match(source, /const trustFactor=profile\?1\+\(\(profile\.trust-60\)\/1000\):1/);
});

test('Coaching is budgeted, season-limited and improves director trust and morale', () => {
  assert.match(source, /canCoachCommercialDirector\(\):boolean/);
  assert.match(source, /profile\.coachedYear!==this\.seasonYear/);
  assert.match(source, /Commercial Director leadership coaching · \$\{staff\.name\}/);
  assert.match(source, /profile\.trust=Math\.min\(100,profile\.trust\+10\)/);
  assert.match(source, /commercialStaffMorale\[role\]=Math\.min\(100,this\.commercialStaffMoraleValue\(role\)\+4\)/);
});

test('Overruling a decision costs trust and morale and returns the domain to principal control', () => {
  assert.match(source, /overruleCommercialDirector\(domain:CommercialDecisionDomain\):void/);
  assert.match(source, /\[domain\]:'principal'/);
  assert.match(source, /profile\.trust=Math\.max\(0,profile\.trust-8\)/);
  assert.match(source, /commercialStaffMorale\[role\]=Math\.max\(0,this\.commercialStaffMoraleValue\(role\)-5\)/);
});

test('Leadership restructuring demotes the director and clears delegated authority', () => {
  assert.match(source, /replaceCommercialDirector\(\):void/);
  assert.match(source, /ambition\.level=1/);
  assert.match(source, /this\.commercialDecisionAuthority=\{recruitment:'principal',sponsorNegotiations:'principal',activationBudgets:'principal'\}/);
  assert.match(source, /aria-label="Commercial director"/);
  assert.match(styles, /commercial-director-style-panel/);
});
