const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html = fs.readFileSync('src/app/app.component.html','utf8');
const models = fs.readFileSync('src/app/app.models.ts','utf8');
const css = fs.readFileSync('src/styles.css','utf8');

test('Adds a bounded, persistent development queue', () => {
  assert.match(models, /QueuedDevelopmentProject/);
  assert.match(ts, /developmentQueue: QueuedDevelopmentProject\[\] = \[\]/);
  assert.match(ts, /canQueueDevelopmentProject\(item: DevelopmentPackage\)/);
  assert.match(ts, /developmentQueue\.length < 5/);
  assert.match(ts, /cancelQueuedDevelopmentProject\(id: string\)/);
  assert.match(ts, /launchQueuedDevelopmentProjects\(\)/);
  assert.match(ts, /developmentQueue:this\.developmentQueue/);
  assert.match(ts, /parsed\.developmentQueue/);
});

test('Queued work launches when a project slot opens and respects available budget', () => {
  assert.match(ts, /while \(this\.developmentProjects\.length < 3 && this\.developmentQueue\.length\)/);
  assert.match(ts, /if \(!this\.canSpendOnCar\(item\.cost\)\) break/);
  assert.match(ts, /this\.developmentProjects = remaining; this\.launchQueuedDevelopmentProjects\(\)/);
  assert.match(ts, /careerBudget - this\.queuedDevelopmentCommitment >= item\.cost/);
});

test('Package cards preview car-stat changes and expose queue actions', () => {
  assert.match(ts, /packageImpactPreview\(item: DevelopmentPackage\)/);
  assert.match(html, /packageImpactPreview\(package\)/);
  assert.match(html, /packageImpactPreview\(package\)/);
  assert.match(html, /queueDevelopmentProject\(package\)[^>]*>Queue</);
  assert.match(html, /Next up/);
  assert.match(html, /cancelQueuedDevelopmentProject\(queued\.id\)/);
  assert.match(css, /\.rd-queue-panel/);
  assert.match(css, /\.package-projection/);
});
