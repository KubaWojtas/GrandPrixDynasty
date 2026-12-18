const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Introduces bounded persistent driver personality evolution traits', () => {
  assert.match(app, /type DriverPersonalityState =/);
  assert.match(app, /driverPersonalityStates: Record<string,DriverPersonalityState> = \{\}/);
  assert.match(app, /driverPersonalityStates:this\.driverPersonalityStates/);
  assert.match(app, /parsed\.driverPersonalityStates/);
  assert.match(app, /state\[key\]=Math\.max\(0,Math\.min\(100,state\[key\]\)\)/);
});

test('memories evolve traits according to event type and impact', () => {
  assert.match(app, /evolveDriverPersonality\(name:string,kind:DriverMemoryEvent\['kind'\],impact:DriverMemoryEvent\['impact'\]\)/);
  assert.match(app, /this\.evolveDriverPersonality\(name,kind,impact\)/);
  assert.match(app, /state\.teamwork\+=positive\?4:negative\?-5:0/);
  assert.match(app, /state\.trust-=negative\?9:4/);
});

test('personality can shift while retaining a deterministic base archetype', () => {
  assert.match(app, /driverPersonalityEvolution\(name:string\)/);
  assert.match(app, /current,base,changed:current!==base\|\|state\.changes>=3/);
  assert.match(app, /if\(state\.teamwork>=72&&state\.trust>=60\)return 'The Team Player'/);
  assert.match(app, /if\(state\.pressureResilience<=32\)return 'The Hothead'/);
});

test('driver relations UI shows evolving personality and four trait meters', () => {
  assert.match(app, /Pressure \{\{ change\.pressureResilience \}\}/);
  assert.match(app, /flexible on ambitions \{\{ change\.ambitionFlexibility \}\}/);
  assert.match(app, /driverPersonalityEvolution\(name\)/);
});

test('personality evolution has responsive and reduced-motion styling', () => {
  assert.match(css, /Evolving driver personalities and relationship traits/);
  assert.match(css, /\.personality-trait-grid/);
  assert.match(css, /@media\(max-width:560px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});

test('new career reset clears personality evolution state', () => {
  assert.match(app, /this\.driverPersonalityStates=\{\};this\.driverRivalry=20/);
});

test('personality state sanitization limits values and handles legacy saves', () => {
  assert.match(app, /this\.driverPersonalityStates=parsed\.driverPersonalityStates&&typeof parsed\.driverPersonalityStates==='object'/);
  assert.match(app, /Math\.max\(0,Math\.min\(100,Math\.round\(v\.pressureResilience\)\)\)/);
  assert.match(app, /:\{\}; this\.selectedDriverRelationName/);
});
