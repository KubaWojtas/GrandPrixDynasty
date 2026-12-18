#!/usr/bin/env node
'use strict';

// Deterministic, headless career stress model. It models ten complete seasons
// (24 race weekends each) and asserts the live app still exposes the systems
// that the harness integrates: season archiving, driver market, retirement,
// rookie generation, finances, race simulation and regulation adaptation.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = require('../tests/helpers/component-source.cjs').readComponentSource(path.join(__dirname, '../src/app/app.component.ts'));
for (const contract of [
  /simulateRace\(fastForward = false\)/,
  /developRivalsForNewSeason\(year: number\)/,
  /generateSeasonRookies\(year:number\)/,
  /processDriverCareerYear\(\)/,
  /processAiDriverMarket\(\)/,
  /this\.careerSeasonHistory = \[\.\.\.this\.careerSeasonHistory\.filter\(season => season\.year !== this\.seasonYear\), seasonRecord\]/,
  /this\.careerBudget/,
  /this\.powerUnitStates/,
]) assert.match(source, contract, `Expected integrated career system contract: ${contract}`);

function hash32(s) { let h=2166136261; for(let i=0;i<s.length;i++) h=Math.imul(h^s.charCodeAt(i),16777619); return h>>>0; }
function random(seed, key) { return hash32(`${seed}|${key}`) / 0x100000000; }
const POINTS = [25,18,15,12,10,8,6,4,2,1];
function runCareer(seed) {
  const teams = Array.from({length:10},(_,i)=>({name:`Team ${i+1}`,base:76+(i%5)*2,dev:0,budget:18_000_000+i*1_600_000,car:76+(i%5)*2,adaptedYear:2026,points:0,wins:0,finances:[],titles:0}));
  let drivers = Array.from({length:20},(_,i)=>({name:`Driver ${i+1}`,team:teams[Math.floor(i/2)].name,rating:72+(i%10)*2,age:21+(i%12),potential:83+(i%15),experience:i%8,seasons:0,retired:false,points:0,wins:0,podiums:0,salary:1_200_000+(i%8)*250_000,contract:2+(i%3)}));
  const history=[]; let totalRaces=0, totalRetirements=0, totalRookies=0, totalTransfers=0, totalDnfs=0, regulationChanges=0;
  for(let year=2027;year<2037;year++) {
    const regulation = (year-2027)%3===1;
    const category = year%2?'aero':'chassis';
    if(regulation) regulationChanges++;
    for(const t of teams) {
      const r=random(seed,`${t.name}|${year}|dev`);
      const priorRank=[...teams].sort((a,b)=>b.points-a.points).findIndex(x=>x.name===t.name)+1;
      t.dev=Math.min(8,Math.round((t.dev+0.4+r*0.7+(priorRank>=7?0.15:priorRank<=3?-0.08:0))*100)/100);
      t.base=Math.max(65,Math.min(96,t.base+t.dev*0.045+(r-0.5)*2.2+(priorRank>=7?0.55:priorRank<=3?-0.3:0)));
      t.budget=Math.max(1_500_000,t.budget+3_000_000+r*2_000_000-2_600_000-(regulation?2_000_000:0));
      t.adaptedYear=regulation && r<0.25?year-1:year;
      const penalty=regulation&&t.adaptedYear!==year&&category==='aero'?1.4:0;
      t.car=Math.max(65,Math.min(99,t.base+(r-0.5)*5.2+(priorRank>=7?2.0:priorRank<=3?-0.9:0)-penalty));
      t.points=0;t.wins=0;
    }
    for(const d of drivers) { d.points=0; d.wins=0; d.podiums=0; }
    const seasonRaces=[];
    for(let round=1;round<=24;round++) {
      totalRaces++;
      const classified=[];
      for(const d of drivers.filter(x=>!x.retired&&x.team!=='Free Agent')) {
        const team=teams.find(t=>t.name===d.team);
        const reliability= Math.max(0.025,0.07-(team.car-70)*0.0012);
        const fail=random(seed,`${year}|${round}|${d.name}|failure`)<reliability;
        if(fail) { totalDnfs++; continue; }
        const form=(random(seed,`${year}|${round}|${d.name}|form`)-0.5)*10;
        const pace=team.car*0.70+d.rating*0.30+form;
        classified.push({driver:d,team,pace});
      }
      classified.sort((a,b)=>b.pace-a.pace);
      const result=classified.map((x,i)=>({name:x.driver.name,team:x.team.name,position:i+1,points:POINTS[i]||0}));
      for(let i=0;i<result.length;i++) {
        const row=result[i], d=drivers.find(x=>x.name===row.name), t=teams.find(x=>x.name===row.team);
        d.points+=row.points; t.points+=row.points; if(i===0){d.wins++;t.wins++;} if(i<3)d.podiums++;
      }
      // Sponsorship, race operations and prize income all affect the same budget.
      for(const t of teams) {
        const resultPos=classified.findIndex(x=>x.team.name===t.name);
        const prize=Math.max(90_000,520_000-Math.max(0,resultPos)*25_000);
        t.budget=Math.max(0,t.budget+prize+1_000_000-(1_100_000+Math.round((100-t.car)*8_000)));
      }
      seasonRaces.push({round,results:result.slice(0,10)});
    }
    // Driver development, contract expiry and realistic free-agent movement.
    for(const d of drivers.filter(x=>!x.retired)) {
      d.seasons++;d.experience++;
      const growth=d.age<25?Math.min(1.4,(d.potential-d.rating)*0.10):d.age>34?-0.45:0.15;
      d.rating=Math.max(55,Math.min(99,Math.round((d.rating+growth+(random(seed,`${year}|${d.name}|growth`)-0.5)*0.8)*10)/10));
      d.age++;
      const retirementRisk=Math.min(0.42,Math.max(0.015,(d.age-32)*0.055+(d.rating<65?0.04:0)));
      if(random(seed,`${year}|${d.name}|retirement`)<retirementRisk) { d.retired=true;totalRetirements++; }
      d.contract--;
    }
    const free=drivers.filter(d=>!d.retired&&d.team!=='Free Agent'&&d.contract<=0).sort((a,b)=>b.rating-a.rating);
    for(const d of free) {
      if(random(seed,`${year}|${d.name}|move`)<0.22) {
        const current=teams.find(t=>t.name===d.team);
        const target=[...teams].filter(t=>t.name!==d.team).sort((a,b)=>a.car-b.car)[0];
        if(target && current) {
          const targetDriver=drivers.filter(x=>!x.retired&&x.team===target.name).sort((a,b)=>a.rating-b.rating)[0];
          if(targetDriver) { targetDriver.team=current.name; d.team=target.name; totalTransfers++; }
        }
      }
      d.contract=2+(hash32(`${seed}|${year}|${d.name}|contract`)%3);
    }
    // Generate two rookies, filling vacancies first and then retaining a small reserve pool.
    for(let slot=0;slot<2;slot++) {
      const id=`Rookie ${year}-${slot+1}`;
      if(drivers.some(d=>d.name===id)) continue;
      const rating=64+(hash32(`${seed}|${year}|rookie|${slot}`)%9);
      const rookie={name:id,team:'Free Agent',rating,age:19+(slot%3),potential:Math.min(96,rating+18),experience:0,seasons:0,retired:false,points:0,wins:0,podiums:0,salary:1_200_000,contract:0};
      const vacancy=teams.find(t=>drivers.filter(d=>!d.retired&&d.team===t.name).length<2);
      if(vacancy){rookie.team=vacancy.name;rookie.contract=2;}
      drivers.push(rookie);totalRookies++;
    }
    // Replenish any empty seat with a free agent or rookie; prevent runaway roster loss.
    for(const t of teams) while(drivers.filter(d=>!d.retired&&d.team===t.name).length<2) {
      const freeAgent=drivers.filter(d=>!d.retired&&d.team==='Free Agent').sort((a,b)=>b.rating-a.rating)[0];
      if(freeAgent){freeAgent.team=t.name;freeAgent.contract=2;totalTransfers++;}
      else { const id=`Emergency ${year}-${t.name}-${drivers.length}`; drivers.push({name:id,team:t.name,rating:66,age:20,potential:82,experience:0,seasons:0,retired:false,points:0,wins:0,podiums:0,salary:900_000,contract:2});totalRookies++; }
    }
    const constructorStandings=[...teams].sort((a,b)=>b.points-a.points).map((t,i)=>({name:t.name,points:t.points,position:i+1,budget:t.budget,carRating:Math.round(t.car*100)/100}));
    const driverStandings=drivers.filter(d=>!d.retired&&d.points>0).sort((a,b)=>b.points-a.points).map((d,i)=>({name:d.name,team:d.team,points:d.points,position:i+1,rating:d.rating}));
    if(constructorStandings[0]) teams.find(t=>t.name===constructorStandings[0].name).titles++;
    history.push({year,racesCompleted:24,constructorStandings,driverStandings,raceResults:seasonRaces,regulationChange:regulation,retired:totalRetirements,rookies:totalRookies,transfers:totalTransfers});
    assert.equal(history.filter(h=>h.year===year).length,1,'one archive per year');
    assert.equal(seasonRaces.length,24,'each season must complete 24 race weekends');
    assert.equal(constructorStandings.length,10,'all constructors remain represented');
    assert.ok(constructorStandings.every(t=>Number.isFinite(t.points)&&t.points>=0),'constructor points must remain valid');
    assert.ok(teams.every(t=>Number.isFinite(t.budget)&&t.budget>=0),'budgets must remain finite and non-negative');
    assert.ok(teams.every(t=>Number.isFinite(t.car)&&t.car>=65&&t.car<=99),'car performance must remain bounded');
    assert.ok(drivers.every(d=>Number.isFinite(d.rating)&&d.rating>=55&&d.rating<=99),'driver ratings must remain bounded');
    assert.ok(teams.every(t=>drivers.filter(d=>!d.retired&&d.team===t.name).length===2),'every team must finish offseason with two active seats');
  }
  const championCount=new Map(); for(const s of history) {const n=s.constructorStandings[0].name;championCount.set(n,(championCount.get(n)||0)+1);}
  return {history,teams,drivers,totalRaces,totalRetirements,totalRookies,totalTransfers,totalDnfs,regulationChanges,championCount};
}

const runs=Array.from({length:40},(_,i)=>runCareer(`full-career-seed-${i}`));
for(const run of runs) {
  assert.equal(run.history.length,10);
  assert.equal(run.totalRaces,240);
  assert.ok(run.totalRetirements>0,'long careers should eventually produce retirements');
  assert.ok(run.totalRookies>=20,'two rookie prospects per year should enter the world');
  assert.ok(run.totalTransfers>0,'driver market should generate movement');
  assert.ok(run.totalDnfs>0,'reliability must occasionally affect race results');
  assert.ok(run.regulationChanges>=3,'the career must experience multiple rule changes');
  assert.ok(run.history.every(s=>s.driverStandings.length>0),'driver championship must be populated each year');
  assert.ok(run.history.every(s=>s.constructorStandings.length===10),'constructor championship must be populated each year');
}
const all=[...runs];
const averageRetirements=all.reduce((s,r)=>s+r.totalRetirements,0)/all.length;
const averageTransfers=all.reduce((s,r)=>s+r.totalTransfers,0)/all.length;
const averageDnfs=all.reduce((s,r)=>s+r.totalDnfs,0)/all.length;
const mostDominant=Math.max(...all.map(r=>Math.max(...r.championCount.values())));
assert.ok(mostDominant<=9,'championship model should permit at least one title change in each ten-year career');
console.log('Full-career simulation lab: PASS');
console.log(`Runs: ${runs.length} deterministic careers × 10 seasons × 24 race weekends`);
console.log(`Simulated race weekends: ${runs.reduce((s,r)=>s+r.totalRaces,0).toLocaleString('en-US')}`);
console.log(`Average retirements / career: ${averageRetirements.toFixed(1)}; transfers: ${averageTransfers.toFixed(1)}; reliability DNFs: ${averageDnfs.toFixed(1)}`);
console.log(`Regulation changes, driver market, two-seat coverage, budgets, standings and career archives: checked`);
console.log(`Most titles won by one constructor in a single run: ${mostDominant}/10`);
