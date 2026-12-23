const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());
const styles = fs.readFileSync('src/styles.css', 'utf8');

test('Stores a validated external succession market and leadership reputation', () => {
  assert.match(source, /type CommercialLeadershipCandidate =/);
  assert.match(source, /commercialSuccessionCandidates:this\.commercialSuccessionCandidates/);
  assert.match(source, /commercialLeadershipReputation:this\.commercialLeadershipReputation/);
  assert.match(source, /parsed\.commercialSuccessionCandidates/);
  assert.match(source, /parsed\.commercialLeadershipReputation/);
});

test('Internal succession promotes a current Commercial Lead and restores commercial authority', () => {
  assert.match(source, /canAppointInternalCommercialSuccessor\(role:CommercialSpecialistRole\)/);
  assert.match(source, /appointInternalCommercialSuccessor\(role:CommercialSpecialistRole\)/);
  assert.match(source, /ambition\.level=2/);
  assert.match(source, /Promoted internally to Commercial Director/);
});

test('Interim leadership can bridge a vacancy without external signing costs', () => {
  assert.match(source, /appointInterimCommercialLead\(role:CommercialSpecialistRole\)/);
  assert.match(source, /commercialInterimSinceYear=this\.seasonYear/);
  assert.match(source, /temporary appointment keeps the department running/);
});

test('External succession candidates have salary, experience, fee and appointment action', () => {
  assert.match(source, /commercialSuccessionMarket\(\):CommercialLeadershipCandidate\[\]/);
  assert.match(source, /canRecruitCommercialSuccessor\(candidate:CommercialLeadershipCandidate\)/);
  assert.match(source, /recruitCommercialSuccessor\(candidate:CommercialLeadershipCandidate\)/);
  assert.match(source, /Commercial Director signing fee/);
  assert.match(source, /recruitCommercialSuccessor\(candidate\)/);
});

test('Vacancy UI presents internal and external options and a persistent reputation track', () => {
  assert.match(source, /Find a director/);
  assert.match(source, /appointInternalCommercialSuccessor\(role\)/);
  assert.match(source, /Make interim/);
  assert.match(source, /Reputation \{\{ commercialLeadershipReputation \}\}/);
  assert.match(styles, /commercial-succession-panel/);
});
