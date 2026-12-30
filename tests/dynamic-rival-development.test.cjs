const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');

test('rival regulation adaptation depends on strategy, matching focus and budget', () => {
  assert.match(app, /philosophy==='Regulation specialist'\?14:philosophy==='Budget-conscious builder'\?-6:0/);
  assert.match(app, /focus===rule\.category\?8:0/);
  assert.match(app, /profile\.budget>=rule\.adaptationCost\+2_000_000/);
  assert.match(app, /Math\.max\(20,Math\.min\(94,58\+/);
});

test('a small rule change costs an unadapted rival the same efficiency as the player', () => {
  assert.match(app, /const efficiency=profile\?\.adaptedYear===rule\.year\?0\.97:rule\.efficiency/);
});

test('regulation specialists lose less in a major rule change', () => {
  assert.match(app, /rivalTeamPhilosophy\(team\.name\) === 'Regulation specialist' \? 0\.2 : 0/);
});
