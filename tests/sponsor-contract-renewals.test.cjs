const { appTemplate } = require('./helpers/app-template.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const app=(require('./helpers/component-source.cjs').readComponent(path.join(root,'src/app/app.component.ts')) + '\n' + fs.readFileSync(path.join(root,'src/app/app.models.ts'), 'utf8') + '\n' + appTemplate());
const css=fs.readFileSync(path.join(root,'src/styles.css'),'utf8');

test('Adds explicit sponsor renewal structures and history fields',()=>{assert.match(app,/renewalStructure\?:'guaranteed'\|'balanced'\|'performance'/);assert.match(app,/renewalCount\?:number/);assert.match(app,/renewalNotice\?:string/);});
test('renewal decisions are gated to active contracts with three or fewer races and between weekends',()=>{assert.match(app,/canResolveSponsorRenewal\(deal:SponsorDeal\)/);assert.match(app,/this\.canManageTeamOrders && this\.sponsorContracts\.some/);assert.match(app,/deal\.remainingRaces<=3/);});
test('guaranteed structure trades bonus upside for predictable income',()=>{assert.match(app,/structure==='guaranteed'.*termRaces:8/s);assert.match(app,/performanceBonus:Math\.round\(deal\.performanceBonus\*0\.85/);});
test('balanced and performance-heavy structures offer different term and bonus profiles',()=>{assert.match(app,/structure==='balanced'.*termRaces:10/s);assert.match(app,/deal\.performanceBonus\*1\.1/);assert.match(app,/termRaces:12/);assert.match(app,/deal\.performanceBonus\*\(confidence>=60\?1\.55:1\.35\)/);});
test('declining a renewal removes only the selected sponsor and records the decision',()=>{assert.match(app,/structure==='walk-away'/);assert.match(app,/this\.sponsorContracts=this\.sponsorContracts\.filter\(item=>item\.id!==deal\.id\)/);assert.match(app,/Sponsor contract declined/);});
test('renewal UI shows risk outlook and four clear contract decisions',()=>{assert.match(app,/Renewal: \{\{ sponsorRenewalRisk\(deal\)/);assert.match(app,/Safe money, 8 races/);assert.match(app,/Balanced, 10 races/);assert.match(app,/Mostly bonus, 12 races/);assert.match(app,/Don't renew/);});
test('renewal outlook responds to satisfaction, repeated misses and brand image',()=>{assert.match(app,/sponsorRenewalRisk\(deal:SponsorDeal\)/);assert.match(app,/deal\.consecutiveMisses\?\?0\)\*8/);assert.match(app,/careerSponsorBrandImage-50/);});
test('sponsor renewal styling exists',()=>{assert.match(css,/Sponsor renewal negotiations and contract structures/);assert.match(css,/@media\(max-width:700px\)/);});
