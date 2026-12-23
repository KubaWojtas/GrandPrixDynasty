const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const source = (require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts') + '\n' + fs.readFileSync('src/app/app.models.ts', 'utf8') + '\n' + appTemplate());

test('Hides exact driver potential and only exposes a scout range', () => {
  assert.match(source, /driverComparisonPotentialLabel\(name:string\): string[\s\S]*?return 'Unknown · scouting required'/);
  assert.match(source, /potentialLow:low,potentialHigh:high,potentialEstimate:estimate/);
  assert.match(source, /Estimated potential range: \$\{low\}–\$\{high\}/);
  assert.doesNotMatch(source, /confident in the \$\{target\.potential\} potential rating/);
  assert.match(source, /potential \{\{ report\.potentialLow \}\}–\{\{ report\.potentialHigh \}\}/);
});

test('Removes direct potential disclosures from academy and development UI', () => {
  assert.match(source, /Their potential stays hidden/);
  assert.doesNotMatch(source, /\{\{ junior\.potential \}\}/);
  assert.match(source, /<strong class="market-rating">\{\{ junior\.rating \}\}<\/strong>/);
  assert.match(source, /academyPotentialEstimate\(prospect: AcademyProspect\): string/);
  assert.match(source, /academy scout's estimated potential range is \$\{this\.academyPotentialEstimate\(lead\)\}/);
  assert.doesNotMatch(source, /has an estimated rating of \$\{junior\.rating\} and potential of \$\{junior\.potential\}/);
});

test('Makes AI driver moves respond to loyalty and unmet ambition', () => {
  assert.match(source, /const relation=this\.driverRelation\(driver\.name\)/);
  assert.match(source, /Math\.round\(\(100-relation\.loyalty\)\*0\.16\)/);
  assert.match(source, /const relationshipPressure=relation\.loyalty<32/);
  assert.match(source, /ambitionFrustration/);
  assert.match(source, /rival-approach-\$\{this\.seasonYear\}-\$\{name\}/);
  assert.match(source, /kind:'rival-driver-approach'/);
});
