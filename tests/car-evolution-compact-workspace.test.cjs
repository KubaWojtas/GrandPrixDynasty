const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = fs.readFileSync('src/app/app.component.html','utf8');
const models = fs.readFileSync('src/app/app.models.ts','utf8');
const css = fs.readFileSync('src/styles.css','utf8');

test('Splits car management into compact focused views', () => {
  for (const tab of ['spec','development','history','rivals','regulations']) assert.ok(ts.includes(`'${tab}'`));
  for (const label of ['Car specification','Development','Evolution','Rivals','Regulations']) assert.ok(html.includes(label));
  assert.match(html, /\*ngIf="carViewTab === 'spec'"/);
  assert.match(html, /\*ngIf="carViewTab === 'development'"/);
  assert.match(css, /\.car-destination-tabs/);
  assert.match(css, /\.car-evolution-row/);
});

test('Delivered R&D records before-and-after car capability values', () => {
  assert.match(ts, /const beforeStat = this\.carPerformanceStats\[statIndex\]/);
  assert.match(ts, /const afterStat = this\.carPerformanceStats\[statIndex\]/);
  assert.match(ts, /beforeStat,afterStat,statLabel/);
  assert.match(models, /beforeStat\?: number; afterStat\?: number; statLabel\?: string/);
  assert.match(html, /report\.beforeStat .* report\.afterStat/);
});

test('Rival and regulation views disclose estimate/context limitations', () => {
  assert.match(html, /Rival cars<\/h2><small>Estimates/);
  assert.match(html, /Next year<\/h2><small>\{\{ upcomingRegulation\.year \}\}/);
  assert.match(html, /carViewTab === 'rivals'/);
  assert.match(html, /carViewTab === 'regulations'/);
});
