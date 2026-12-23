const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds a persisted, bounded per-driver memory ledger', () => {
  assert.match(app, /type DriverMemoryEvent =/);
  assert.match(app, /driverLoyaltyMemories: DriverMemoryEvent\[\] = \[\]/);
  assert.match(app, /driverLoyaltyMemories:this\.driverLoyaltyMemories/);
  assert.match(app, /parsed\.driverLoyaltyMemories/);
  assert.match(app, /this\.driverLoyaltyMemories=this\.driverLoyaltyMemories\.slice\(0,60\)/);
});

test('promise outcomes create explicit positive and negative memories', () => {
  assert.match(app, /recordDriverMemory\(item\.driverName,'promise-kept'/);
  assert.match(app, /recordDriverMemory\(item\.driverName,'promise-broken'/);
  assert.match(app, /recordDriverMemory\(item\.driverName,'meeting'/);
});

test('contract agreements, private meetings, agent outcomes and team orders are remembered', () => {
  assert.match(app, /recordDriverMemory\(flow\.target,'contract-renewed'/);
  assert.match(app, /recordDriverMemory\(flow\.target,'meeting'/);
  assert.match(app, /recordDriverMemory\(name,'agent-outcome'/);
  assert.match(app, /recordDriverMemory\(support\.displayName\|\|support\.name,'team-orders'/);
});

test('driver memories are displayed and influence retention risk without replacing existing factors', () => {
  assert.match(app, /driverMemoryTitle\(memory\.kind\)/);
  assert.match(app, /driverLoyaltyMemoriesFor\(/);
  assert.match(app, /const memoryRisk=this\.driverMemoryBalance\(name\)/);
  assert.match(app, /contractRisk\+trustRisk\+moraleRisk\+interestRisk\+ambitionRisk\+agent\.brokenPromises\*3\+memoryRisk/);
});

test('memory UI is responsive and reduced-motion aware', () => {
  assert.match(css, /Persistent driver loyalty memories/);
  assert.match(css, /\.driver-memory-list/);
  assert.match(css, /@media\(max-width:760px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
