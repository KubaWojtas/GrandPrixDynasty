const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + fs.readFileSync(path.join(root, 'src/app/app.component.html'), 'utf8'));
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('Adds a persistent teammate relationship profile with bounded core traits', () => {
  assert.match(app, /type TeammateRelationship =/);
  assert.match(app, /teammateRelationships: Record<string,TeammateRelationship> = \{\}/);
  assert.match(app, /teammateRelationships:this\.teammateRelationships/);
  assert.match(app, /parsed\.teammateRelationships&&typeof parsed\.teammateRelationships==='object'/);
  assert.match(app, /respect:Math\.max\(0,Math\.min\(100,Math\.round\(v\.respect\)\)\)/);
});

test('teammate relationship evolves from race results and avoids duplicate processing', () => {
  assert.match(app, /processTeammateRelationshipAfterRace\(race:Race,finish:any\[\]\)/);
  assert.match(app, /pair\.lastProcessedKey===key/);
  assert.match(app, /pair\.sharedPodiums\+\+/);
  assert.match(app, /pair\.friction=Math\.min\(100,pair\.friction\+5\)/);
  assert.match(app, /this\.processTeammateRelationshipAfterRace\(race,finish\)/);
});

test('team orders affect the long-term relationship and private mediation is actionable', () => {
  assert.match(app, /if\(this\.teamOrderPolicy!=='equal'\).*pair\.friction=Math\.min\(100,pair\.friction\+2\)/);
  assert.match(app, /mediateTeammateRelationship\(\):void/);
  assert.match(app, /pair\.friction=Math\.max\(0,pair\.friction-14\)/);
  assert.match(app, /recordTeammateStory\(pair,'Private mediation'/);
});

test('relationship UI communicates allies, respectful rivalry and hostility', () => {
  assert.match(app, /class="ui-card drivers-pair"/);
  assert.match(app, /Close allies/);
  assert.match(app, /Respectful rivals/);
  assert.match(app, /Hostile rivals/);
  assert.match(app, /mediateTeammateRelationship\(\)/);
});

test('teammate history is bounded and old saves remain compatible', () => {
  assert.match(app, /pair\.history=pair\.history\.slice\(0,12\)/);
  assert.match(app, /history:Array\.isArray\(v\.history\)/);
  assert.match(app, /this\.driverPersonalityStates=\{\};this\.driverRivalry=20;this\.teammateRelationships=\{\}/);
});

test('Includes responsive and reduced-motion styling', () => {
  assert.match(css, /Evolving teammate respect, friendship and rivalry/);
  assert.match(css, /\.teammate-relationship-meters/);
  assert.match(css, /@media\(max-width:560px\)/);
  assert.match(css, /prefers-reduced-motion:reduce/);
});
