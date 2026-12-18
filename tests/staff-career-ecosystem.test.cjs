const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('./helpers/component-source.cjs').readComponent(path.join(__dirname, '../src/app/app.component.ts'));
const html = fs.readFileSync(path.join(__dirname, '../src/app/app.component.html'), 'utf8');
const css = fs.readFileSync(path.join(__dirname, '../src/styles.css'), 'utf8');

test('staff career records retain former employees, reputation and career achievements', () => {
  assert.match(ts, /staffCareerRecords:/);
  assert.match(ts, /archiveStaffCareer\(/);
  assert.match(ts, /staffCareerReputation\(/);
  assert.match(ts, /staffHallOfFameEntries\(/);
});

test('AI paddock teams make deterministic annual staff appointments', () => {
  assert.match(ts, /processPaddockStaffMarket\(\)/);
  assert.match(ts, /staffPaddockProcessedYears\.includes\(this\.seasonYear\)/);
  assert.match(ts, /paddockStaffMovements/);
  assert.match(ts, /paddock-staff-market/);
});

test('junior staff progress over seasons and internal succession is recommended', () => {
  assert.match(ts, /protege\.experienceYears=Math\.min\(30,protege\.experienceYears\+1\)/);
  assert.match(ts, /staffSuccessionRecommendation\(/);
  assert.match(html, /Next in line/);
});

test('staff history, AI movements and processed-year guards persist and migrate safely', () => {
  assert.match(ts, /staffCareerRecords:this\.staffCareerRecords/);
  assert.match(ts, /paddockStaffMovements:this\.paddockStaffMovements/);
  assert.match(ts, /staffPaddockProcessedYears:this\.staffPaddockProcessedYears/);
  assert.match(ts, /parsed\?\.staffCareerRecords/);
  assert.match(ts, /parsed\?\.paddockStaffMovements/);
});

test('staff career ecosystem is visible and responsive in Staff management', () => {
  assert.match(html, /aria-label="Hire from rivals"/);
  assert.match(html, /Hall of fame/);
  assert.match(html, /Recent moves/);
  assert.match(css, /\.staff-alert\{/);
  assert.match(css, /@media\(max-width:760px\)\{[^@]*\.staff-positions,\.staff-offer\{/s);
});
