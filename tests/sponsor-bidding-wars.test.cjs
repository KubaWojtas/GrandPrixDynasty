const { appTemplate } = require('./helpers/app-template.cjs');
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const app = (require('./helpers/component-source.cjs').readComponent(path.join(root, 'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root, 'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css = fs.readFileSync(path.join(root, 'src/styles.css'), 'utf8');
test('Adds a once-per-window rival sponsor scouting action', () => {
  assert.match(app, /canGenerateRivalSponsorApproaches\(\):boolean/);
  assert.match(app, /generateRivalSponsorApproaches\(\):void/);
  assert.match(app, /:poach/);
  assert.match(app, /paddockActionsAvailable/);
});
test('rival offers can be retained, matched, or released with consequences', () => {
  assert.match(app, /respondToRivalSponsor\(approach,'retain'\)/);
  assert.match(app, /respondToRivalSponsor\(approach,'match'\)/);
  assert.match(app, /respondToRivalSponsor\(approach,'release'\)/);
  assert.match(app, /deal\.basePayment=Math\.max\(deal\.basePayment,current\.offer\)/);
  assert.match(app, /this\.sponsorContracts=this\.sponsorContracts\.filter\(item=>item\.id!==deal\.id\)/);
});
test('rival approach state is saved and validated on load', () => {
  assert.match(app, /rivalSponsorMarket:this\.rivalSponsorMarket/);
  assert.match(app, /\(market\|exclusive\|poach\)/);
  assert.match(app, /'retained'\]\.includes\(x\.status\)/);
  assert.match(app, /contractId:typeof x\.contractId==='string'/);
});
test('Has responsive UI only', () => {
  assert.match(app, /Rival sponsor approaches/);
  assert.match(css, /Rival sponsor bidding wars and partner retention/);
});
