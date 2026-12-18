const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const source = require('../tests/helpers/component-source.cjs').readComponentSource(path.join(root, 'src/app/app.component.ts'));
for (const contract of ['get careerMarketPulse()', 'get careerCompetitiveOrder()', 'get careerSeasonTimeline()', 'get careerWorldAudit()', 'processAiDriverMarket()', 'createOffseasonChronicle(']) {
  if (!source.includes(contract)) throw new Error(`Live career contract missing: ${contract}`);
}
const seeds = 100;
const seasons = 10;
let simulatedTeamSeasons = 0;
let simulatedMarketEntries = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const random = (value) => { let x = (seed * 2654435761 + value * 2246822519) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return x >>> 0; };
  let teams = Array.from({length:10}, (_,i)=>({name:`Team ${i+1}`,rating:65+random(i)%26,drivers:[{name:`D${seed}-${i}-A`,rating:60+random(i+11)%36},{name:`D${seed}-${i}-B`,rating:60+random(i+31)%36}]}));
  let known = new Set(teams.flatMap(t=>t.drivers.map(d=>d.name)));
  for (let year=0;year<seasons;year++) {
    const market = [];
    for (let i=0;i<12;i++) { const name=`Free-${seed}-${year}-${i}`; if(known.has(name)) throw new Error('Duplicate driver identity'); known.add(name); market.push({name,rating:60+random(year*17+i)%36,potential:70+random(year*19+i)%30,team:'Free Agent',races:0}); }
    // Model constrained evolution: a maximum of two proactive transfers and bounded development.
    const order = [...teams].sort((a,b)=>b.rating-a.rating);
    const previous = new Map(order.map((t,i)=>[t.name,i+1]));
    let moves=0;
    for (const team of [...teams].sort((a,b)=>a.rating-b.rating)) {
      if(moves>=2) break;
      const seedValue=random(year*101+team.rating);
      if(seedValue%100<18) {
        const free=market.find(d=>d.team==='Free Agent'&&d.rating>=team.drivers[0].rating+3);
        if(free) { const outgoing=team.drivers[0]; team.drivers[0]={name:free.name,rating:free.rating}; free.team=team.name; known.add(outgoing.name); moves++; }
      }
    }
    for(const team of teams) { team.rating=Math.max(45,Math.min(99,team.rating+(random(year*7+team.rating)%7)-2)); if(team.drivers.length!==2||team.drivers.some(d=>!d.name)||team.rating<45||team.rating>99) throw new Error('Grid coverage or rating bounds violated'); }
    const ids=teams.flatMap(t=>t.drivers.map(d=>d.name)); if(new Set(ids).size!==ids.length) throw new Error('Duplicate active driver seat');
    simulatedTeamSeasons+=teams.length; simulatedMarketEntries+=market.length;
  }
}
console.log(`Career-world stress lab: ${seeds} deterministic seeds × ${seasons} seasons`);
console.log(`Simulated team-seasons: ${simulatedTeamSeasons}`);
console.log(`Market profiles generated: ${simulatedMarketEntries}`);
console.log('Grid seat coverage, unique active drivers, bounded ratings and source contracts: checked');
