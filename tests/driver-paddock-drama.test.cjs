const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds persistent external paddock relationship profiles', () => {
  assert.match(app, /type PaddockDriverRelationship =/);
  assert.match(app, /paddockDriverRelationships: Record<string,PaddockDriverRelationship> = \{\}/);
  assert.match(app, /paddockDriverRelationships:this\.paddockDriverRelationships/);
  assert.match(app, /parsed\.paddockDriverRelationships&&typeof parsed\.paddockDriverRelationships==='object'/);
});
test('close results between different teams create relationship stories', () => {
  assert.match(app, /processPaddockRelationshipsAfterRace\(race:Race\)/);
  assert.match(app, /a\.team===b\.team/);
  assert.match(app, /Math\.abs\(a\.position-b\.position\)<=1/);
  assert.match(app, /pair\.lastProcessedKey===processed/);
  assert.match(app, /this\.processPaddockRelationshipsAfterRace\(race\)/);
});
test('paddock relationship traits and history are bounded', () => {
  assert.match(app, /pair\.history=pair\.history\.slice\(0,8\)/);
  assert.match(app, /slice\(0,100\)\.map\(\(\[key,v\]:any\)=>\[key,\{key,driverA:v\.driverA/);
  assert.match(app, /paddockDramaNews=Array\.isArray\(parsed\.paddockDramaNews\)/);
});
test('manager can praise or challenge a cross-team rivalry between race weekends', () => {
  assert.match(app, /respondToPaddockRelationship\(key:string,choice:'praise'\|'challenge'\):void/);
  assert.match(app, /Public respect shown/);
  assert.match(app, /Public mind games/);
  assert.match(app, /this\.sponsorReputation=Math\.min\(100,this\.sponsorReputation\+1\)/);
  assert.match(app, /Paddock statements are available between race weekends/);
});
test('Driver Relations UI exposes rivalry meters, stories and actionable responses', () => {
  assert.match(app, /class="ui-card drivers-paddock"/);
  assert.match(app, /paddockDriverRivalries/);
  assert.match(app, /Praise their racing/);
  assert.match(app, /Play mind games/);
  assert.match(app, /Paddock headlines/);
});
test('new paddock state is reset for a fresh career and persisted for existing careers', () => {
  assert.match(app, /this\.paddockDriverRelationships=\{\};this\.paddockDramaNews=\[\];this\.selectedPaddockRelationshipKey=''/);
  assert.match(app, /selectedPaddockRelationshipKey:this\.selectedPaddockRelationshipKey/);
});
test('paddock drama has responsive styling', () => {
  assert.match(css, /External driver relationships and paddock drama/);
  assert.match(css, /\.paddock-rivalry-meters/);
  assert.match(css, /@media\(max-width:560px\)/);
});
