#!/usr/bin/env node
/**
 * Builds src/app/domain/draft-catalogue.ts, the cards of draft mode, from Jolpica F1 (the season openers and the
 * constructors' standings of 2000 to 2026). Run it again only when a season has to be added or a card is wrong.
 */
const fs = require('node:fs');
const path = require('node:path');
const { loadTs } = require('../tests/helpers/load-ts.cjs');

const FIRST = 2000, LAST = 2026;
const API = 'https://api.jolpi.ca/ergast/f1';
const OUT = path.join(__dirname, '..', 'src', 'app', 'domain', 'draft-catalogue.ts');

const { HistoricalDataFeature } = loadTs('src/app/features/historical-data.feature.ts');
const { hash } = loadTs('src/app/domain/draft-picks.ts');
const { startSeason } = loadTs('src/app/domain/start-seasons.ts');
const history = Object.assign(Object.create(HistoricalDataFeature.prototype), { hash });

/** Corrections on the game's own tables: [team id, first season, last season, name]. Principals are those of the season opener. */
const ENGINES = [
  ['brawn', 2009, 2009, 'Mercedes'], ['mf1', 2006, 2006, 'Toyota'], ['bar', 2000, 2005, 'Honda'], ['benetton', 2000, 2000, 'Supertec'], ['minardi', 2000, 2000, 'Fondmetal'],
  ['minardi', 2001, 2001, 'European'], ['minardi', 2002, 2002, 'Asiatech'], ['arrows', 2001, 2001, 'Asiatech'],
  ['jordan', 2000, 2000, 'Mugen Honda'], ['jordan', 2001, 2002, 'Honda'], ['jordan', 2003, 2004, 'Cosworth'], ['jaguar', 2000, 2004, 'Cosworth'],
  ['sauber', 2000, 2005, 'Ferrari'], ['toro_rosso', 2006, 2006, 'Cosworth'], ['toro_rosso', 2016, 2016, 'Ferrari'], ['force_india', 2008, 2008, 'Ferrari'],
  ['lotus_racing', 2011, 2011, 'Renault'], ['lotus_f1', 2015, 2015, 'Mercedes'], ['manor', 2016, 2016, 'Mercedes'],
  ['red_bull', 2019, 2021, 'Honda'], ['toro_rosso', 2018, 2019, 'Honda'], ['alphatauri', 2020, 2021, 'Honda'],
  ['red_bull', 2022, 2025, 'Honda RBPT'], ['alphatauri', 2022, 2023, 'Honda RBPT'], ['rb', 2024, 2025, 'Honda RBPT'],
  ['red_bull', 2026, 2026, 'Red Bull Ford'], ['rb', 2026, 2026, 'Red Bull Ford'], ['aston_martin', 2026, 2026, 'Honda'], ['alpine', 2026, 2026, 'Mercedes'],
];
const PRINCIPALS = [
  ['brawn', 2009, 2009, 'Ross Brawn'], ['mf1', 2006, 2006, 'Colin Kolles'], ['cadillac', 2026, 2026, 'Graeme Lowdon'], ['ferrari', 2023, 2026, 'Fred Vasseur'], ['jaguar', 2000, 2000, 'Neil Ressler'], ['jaguar', 2003, 2003, 'Tony Purnell'],
  ['minardi', 2000, 2000, 'Gabriele Rumi'], ['bar', 2002, 2004, 'David Richards'], ['honda', 2008, 2008, 'Ross Brawn'], ['jordan', 2005, 2005, 'Colin Kolles'],
  ['toyota', 2002, 2003, 'Ove Andersson'], ['toyota', 2004, 2007, 'Tsutomu Tomita'], ['renault', 2016, 2016, 'Fred Vasseur'],
  ['alpine', 2021, 2021, 'Marcin Budkowski'], ['alpine', 2023, 2023, 'Otmar Szafnauer'], ['alpine', 2024, 2024, 'Bruno Famin'], ['alpine', 2025, 2025, 'Oliver Oakes'],
  ['rb', 2024, 2025, 'Laurent Mekies'], ['rb', 2026, 2026, 'Alan Permane'], ['sauber', 2010, 2012, 'Peter Sauber'], ['sauber', 2018, 2018, 'Fred Vasseur'],
  ['alfa', 2019, 2022, 'Fred Vasseur'], ['force_india', 2008, 2008, 'Colin Kolles'], ['racing_point', 2019, 2020, 'Otmar Szafnauer'],
  ['aston_martin', 2021, 2021, 'Otmar Szafnauer'], ['aston_martin', 2022, 2024, 'Mike Krack'], ['aston_martin', 2025, 2025, 'Andy Cowell'], ['aston_martin', 2026, 2026, 'Adrian Newey'],
  ['lotus_f1', 2014, 2015, 'Gérard Lopez'], ['manor', 2016, 2016, 'Dave Ryan'], ['hrt', 2012, 2012, 'Luis Pérez-Sala'],
];
const COLORS = [['brawn', 2009, 2009, '#d6e264'], ['renault', 2000, 2011, '#ffd800'], ['rb', 2024, 2026, '#6692ff'], ['audi', 2026, 2026, '#f50537'], ['cadillac', 2026, 2026, '#eeeeee']];
const DRIVER_NAMES = { 'Alexander Albon': 'Alex Albon', 'Andrea Kimi Antonelli': 'Kimi Antonelli' };
const TEAM_NAMES = { rb: 'Racing Bulls' };
/** Teams without a usable place in the standings: McLaren lost its 2007 points, but was second on the track. */
const PLACES = { 'mclaren-2007': 2 };

const corrected = (table, id, season) => table.find(row => row[0] === id && season >= row[1] && season <= row[2])?.[3];
const wait = ms => new Promise(done => setTimeout(done, ms));

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': 'draft-catalogue-script/1.0' } });
    if (response.ok) return (await response.json()).MRData;
    if (attempt === 4) throw new Error(`${url}: ${response.status}`);
    await wait(attempt * 5000);
  }
}

async function season(year) {
  const results = (await get(`${API}/${year}/1/results.json?limit=100`)).RaceTable.Races[0]?.Results ?? [];
  await wait(400);
  const standings = (await get(`${API}/${year}/constructorstandings.json?limit=100`)).StandingsTable.StandingsLists[0]?.ConstructorStandings ?? [];
  await wait(400);
  if (results.length < 18 || standings.length < 9) throw new Error(`${year}: the season is not complete`);
  const teams = new Map();
  for (const { Constructor, Driver } of results) {
    const id = Constructor.constructorId;
    if (!teams.has(id)) teams.set(id, { id, name: TEAM_NAMES[id] ?? Constructor.name.replace(/ F1( Team)?$/, ''), drivers: [] });
    const name = `${Driver.givenName} ${Driver.familyName}`;
    teams.get(id).drivers.push(DRIVER_NAMES[name] ?? name);
  }
  return [...teams.values()].map(team => {
    const row = standings.find(entry => entry.Constructor.constructorId === team.id);
    if (!row) throw new Error(`${year}: no place for ${team.id}`);
    // Teams that scored nothing are listed without a position: they count as last.
    const place = PLACES[`${team.id}-${year}`] ?? (Number(row.position) || teams.size);
    const supplier = corrected(ENGINES, team.id, year) ?? history.engineSupplierFor(team.name, year);
    return {
      team: team.name, season: year, color: corrected(COLORS, team.id, year) ?? history.historicalTeamColor(team.name),
      rating: Math.max(78, Math.round(98 - 20 * (place - 1) / (teams.size - 1))),
      engine: history.engineVersionName(supplier, year), principal: corrected(PRINCIPALS, team.id, year) ?? history.principalFor(team.name, year), drivers: team.drivers.slice(0, 2),
    };
  }).sort((a, b) => b.rating - a.rating);
}

/** The game's start grid of 2027 follows the real results of 2026, so it knows the drivers of that season best. */
const latest = new Map(startSeason(2027).teams.flatMap(team => team.drivers).map(driver => [driver.name, driver.rating]));

/** Drivers the game's own table does not know. It would make up a number from their name, so they are rated here on the same scale. */
const DRIVER_RATINGS = {
  'Giancarlo Fisichella': 87, 'Heinz-Harald Frentzen': 87, 'Jean Alesi': 87, 'Johnny Herbert': 84, 'Olivier Panis': 83, 'Timo Glock': 83, 'Jules Bianchi': 83,
  'Alexander Wurz': 82, 'Mika Salo': 82, 'Jos Verstappen': 81, 'Cristiano da Matta': 80, 'Allan McNish': 79, 'Justin Wilson': 79, 'Jaime Alguersuari': 79,
  'Pedro Diniz': 78, 'Marc Gené': 78, 'Ricardo Zonta': 77, 'Antônio Pizzonia': 77, 'Lucas di Grassi': 77, 'Luciano Burti': 76, 'Enrique Bernoldi': 75, "Jérôme d'Ambrosio": 75,
  'Giorgio Pantano': 74, 'Gianmaria Bruni': 74, 'Ralph Firman': 74, 'Tarso Marques': 73, 'Patrick Friesacher': 72, 'Gastón Mazzacane': 71, 'Zsolt Baumgartner': 71, 'Yuji Ide': 70,
  'Isack Hadjar': 82, 'Oliver Bearman': 82, 'Gabriel Bortoleto': 80,
};
const ratingTable = history.historicalDriverRating.toString();
function driverRating(name, year) {
  if (year === 2026 && latest.has(name)) return latest.get(name);
  if (DRIVER_RATINGS[name]) return DRIVER_RATINGS[name];
  const key = name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
  if (!new RegExp(`\\b${key}:`).test(ratingTable)) throw new Error(`${year}: no rating for ${name}`);
  return history.historicalDriverRating(name, year);
}

(async () => {
  const drivers = [], engines = [], principals = [];
  for (let year = FIRST; year <= LAST; year++) {
    const engineNames = new Set();
    for (const { team, season: at, color, rating, engine, principal, drivers: names } of await season(year)) {
      const card = (name, value) => ({ name, team, season: at, rating: value, color });
      for (const name of names) drivers.push(card(name, driverRating(name, year)));
      if (!engineNames.has(engine)) engines.push(card(engine, rating));
      engineNames.add(engine);
      principals.push(card(principal, rating));
      console.log(`${year} | ${team} | ${rating} | ${engine} | ${principal} | ${names.join(', ')}`);
    }
  }
  const list = cards => `[\n${cards.map(card => `    ${JSON.stringify(card)},`).join('\n')}\n  ]`;
  fs.writeFileSync(OUT, `import type { DraftCatalogue } from './draft-picks';

/** The cards of draft mode. Made by scripts/build-draft-catalogue.cjs: change that script, not this file. */
export const DRAFT_CATALOGUE: DraftCatalogue = {
  drivers: ${list(drivers)},
  engines: ${list(engines)},
  principals: ${list(principals)},
};
`);
})().catch(error => { console.error(error.message); process.exitCode = 1; });
