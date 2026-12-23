const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Exposes seasonal sponsor performance reviews', () => {
  assert.match(app, /canReviewSponsorPerformance\(deal:SponsorDeal\)/);
  assert.match(app, /reviewSponsorPerformance\(deal:SponsorDeal\)/);
  assert.match(app, /deal\.performanceReviewYear!==this\.seasonYear/);
  assert.match(app, /return this\.paddockActionsAvailable \? 'Yearly review'/);
});

test('Review outcomes change renewal guarantees and sponsor confidence', () => {
  assert.match(app, /outcome==='excellent'\?0\.08:outcome==='underperforming'\?-0\.12:0/);
  assert.match(app, /confidence>=65\?1\.05:0\.9\)\*\(1\+\(deal\.renewalAdjustment\?\?0\)\)/);
  assert.match(app, /this\.sponsorReputation=Math\.max\(0,this\.sponsorReputation-2\)/);
  assert.match(app, /Sponsor performance review/);
});

test('Review state is saved and validated for legacy careers', () => {
  assert.match(app, /performanceReviewYear:Number\.isFinite\(deal\.performanceReviewYear\)/);
  assert.match(app, /performanceReviewOutcome:\['excellent','on-track','underperforming'\]/);
  assert.match(app, /renewalAdjustment:Math\.max\(-0\.12,Math\.min\(0\.08/);
  assert.match(css, /sponsor-performance-review/);
});
