const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const component = require('./helpers/component-source.cjs').readComponent('src/app/app.component.ts');

test('academy promotion can trigger a real rival seat succession chain',()=>{
  assert.match(component,/const rivalSeat=rival\.drivers\.map\(\(driver,index\)=>\(\{driver,index\}\)\)/);
  assert.match(component,/current\.rating>=rivalSeat\.driver\.rating\+4/);
  assert.match(component,/rival\.drivers\[rivalSeat\.index\]=\{name:oldName,rating:current\.rating,team:rival\.name\}/);
});
test('displaced rival driver enters free agency and duplicate market records are avoided',()=>{
  assert.match(component,/this\.careerDriverMarket=this\.careerDriverMarket\.filter\(driver=>driver\.name!==oldName&&driver\.name!==displaced\.name\)/);
  assert.match(component,/name:displaced\.name,rating:displaced\.rating,potential:displaced\.rating,currentTeam:'Free Agent'/);
  assert.match(component,/the transfer chain opens another seat in the market/);
});
test('transfer succession remains deterministic and reports its consequences',()=>{
  assert.match(component,/this\.hash\(`\$\{rival\.name\}\|\$\{displaced\.name\}\|\$\{oldName\}`\)/);
  assert.match(component,/successionNote/);
  assert.match(component,/addCareerMail\('management','Academy promotion'/);
});
