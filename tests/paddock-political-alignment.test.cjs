const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds persistent bounded political alignment and pressure fields', () => {
  assert.match(app, /alliance\?:'neutral'\|'ally'\|'target'/);
  assert.match(app, /politicalPressure\?:number/);
  assert.match(app, /championshipPressure\?:number/);
  assert.match(app, /politicalPressure:Math\.max\(0,Math\.min\(100/);
});
test('manager can publicly back, de-escalate, or weaponize a rivalry', () => {
  assert.match(app, /respondToPaddockPolitics\(key:string,choice:'back'\|'restraint'\|'weaponize'\)/);
  assert.match(app, /Public backing issued/);
  assert.match(app, /Call for restraint/);
  assert.match(app, /Championship mind games/);
  assert.match(app, /Paddock politics can only be handled between race weekends/);
});
test('championship pressure is derived from actual completed race points', () => {
  assert.match(app, /paddockChampionshipPressure\(pair:PaddockDriverRelationship\)/);
  assert.match(app, /this\.completedRaces\.reduce/);
  assert.match(app, /pair\.championshipPressure=this\.paddockChampionshipPressure\(pair\)/);
});
test('political pressure and alliances can influence later race relationship evolution', () => {
  assert.match(app, /pair\.alliance==='ally'/);
  assert.match(app, /pair\.politicalPressure\|\|0\)>=60/);
  assert.match(app, /Championship mind games spill onto the track/);
});
test('politics UI shows alignment, championship pressure and three management choices', () => {
  assert.match(app, /paddockPoliticsLabel\(pair\)/);
  assert.match(app, /Back them in public/);
  assert.match(app, /Ask for calm/);
  assert.match(app, /Use the title fight/);
});
test('State is persisted through existing relationship save data and old saves default safely', () => {
  assert.match(app, /paddockDriverRelationships:this\.paddockDriverRelationships/);
  assert.match(app, /alliance:\['neutral','ally','target'\]\.includes\(v\.alliance\)\?v\.alliance:'neutral'/);
  assert.match(app, /this\.paddockDriverRelationships=\{\};this\.paddockDramaNews=\[\]/);
});
test('paddock politics strip is responsive', () => {
  assert.match(css, /Paddock politics and championship mind games/);
  assert.match(css, /\.paddock-politics-strip/);
});
