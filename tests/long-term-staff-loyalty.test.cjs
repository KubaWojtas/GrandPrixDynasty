const { appTemplate } = require('./helpers/app-template.cjs');
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const ts=require('./helpers/component-source.cjs').readComponent(path.join(root,'src/app/app.component.ts'));
const html=appTemplate();

test('Persists identity-bound long-term staff contracts',()=>{
 assert.match(ts,/staffLongTermContracts: Partial<Record<StaffRole/);
 assert.match(ts,/staffLongTermContracts:this\.staffLongTermContracts/);
 assert.match(ts,/parsed\?\.staffLongTermContracts/);
 assert.match(ts,/c\.staffId===staff\.id/);
});
test('Annual staff reviews evolve loyalty from leadership relationship and ambition',()=>{
 assert.match(ts,/this\.processStaffAnnualReview\(\)/);
 assert.match(ts,/processStaffAnnualReview/);
 assert.match(ts,/relation\.trust-60/);
 assert.match(ts,/relation\.confidence-60/);
 assert.match(ts,/relation\.friction/);
 assert.match(ts,/ambition\.satisfaction-60/);
});
test('Low loyalty can create a career-ending staff resignation without random repeated processing',()=>{
 assert.match(ts,/staff-loyalty-review/);
 assert.match(ts,/contract\.lastReviewYear===this\.seasonYear/);
 assert.match(ts,/has resigned after a prolonged breakdown in trust and commitment/);
});
test('Staff can negotiate a multi-year renewal with cost and loyalty consequences',()=>{
 assert.match(ts,/renewLongTermStaffContract\(role:StaffRole,years:number\)/);
 assert.match(ts,/this\.openStaffContractTalk\(staff,false,years\)/);
 assert.match(ts,/longTerm\.yearsRemaining = terms\.years/);
 assert.match(ts,/longTerm\.loyalty = Math\.min\(100, longTerm\.loyalty \+ \(generosity >= 0 \? 10/);
});
test('Staff management exposes loyalty, contract years and renewal action',()=>{
 assert.match(html,/left on their long-term deal/);
 assert.match(html,/staffLongTermState\(role\.key\) as longTerm/);
 assert.match(html,/Offer 2 years/);
 assert.match(html,/Offer 3 years/);
});
