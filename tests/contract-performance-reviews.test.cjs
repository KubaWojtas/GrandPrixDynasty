const { appTemplate } = require('./helpers/app-template.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const model=fs.readFileSync('src/app/app.models.ts','utf8');
const source=require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');
const html=appTemplate();
test('Persists annual review outcome and exit clause activation',()=>{
 assert.match(model,/lastPerformanceReviewYear\?:number/);
 assert.match(model,/lastPerformanceReviewOutcome\?:'exceeded'\|'met'\|'missed'/);
 assert.match(model,/exitClauseTriggeredYear\?:number/);
});
test('Scores contractual performance against the agreed target',()=>{
 assert.match(source,/driverContractReview\(driver:FantasyAsset\)/);
 assert.match(source,/target==='points'\?stats\.points>0/);
 assert.match(source,/target==='podium'\?position<=3/);
 assert.match(source,/this\.finalFantasyStanding\?\.position/);
});
test('Reviews are season-end only and cannot be repeated',()=>{
 assert.match(source,/canReviewDriverContract\(driver:FantasyAsset\)/);
 assert.match(source,/this\.seasonComplete&&contract\.lastPerformanceReviewYear!==this\.seasonYear/);
});
test('Rewards exceeded targets and penalises missed targets',()=>{
 assert.match(source,/relation\.loyalty=Math\.min\(100,relation\.loyalty\+5\)/);
 assert.match(source,/agent\.rivalInterest=Math\.min\(100,agent\.rivalInterest\+12\)/);
 assert.match(source,/contract\.annualPerformanceBonus/);
});
test('Exit clauses create a decision rather than automatic departure',()=>{
 assert.match(source,/kind:'driver-release-request'/);
 assert.doesNotMatch(source.match(/reviewDriverContract\(driver:FantasyAsset\):void \{[\s\S]*?\n  driverSalaryPerRace/)?.[0] || '',/contract\.racesRemaining=0/);
 assert.match(source,/exitClauseTriggeredYear!==this\.seasonYear/);
});
test('Exposes concise review controls in the existing contract cards',()=>{
 assert.match(html,/REVIEW PERFORMANCE/);
 assert.match(html,/reviewDriverContract\(driver\)/);
});
