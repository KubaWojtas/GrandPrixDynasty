#!/usr/bin/env node
/**
 * Builds src/app/domain/draft-catalogue.ts, the cards of draft mode, from Jolpica F1 (the constructors' standings and every
 * grid and race result of 2000 to 2026). Run it again only when a season has to be added or a card is wrong. The site allows
 * few requests, so the first run takes about 20 minutes. The results are kept in a temporary folder, and a stopped run goes on there.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadTs } = require('../tests/helpers/load-ts.cjs');
const { seasonRating } = require('./season-rating.cjs');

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
    if (attempt === 7) throw new Error(`${url}: ${response.status}`);
    await wait(attempt * 5000);
  }
}

/** Every result of a season: `kind` is "results" or "qualifying". */
async function rounds(year, kind) {
  const folder = path.join(os.tmpdir(), 'draft-catalogue'), file = path.join(folder, `${year}-${kind}.json`);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const rows = [];
  for (let offset = 0, total = 1; offset < total; offset += 100) {
    const data = await get(`${API}/${year}/${kind}.json?limit=100&offset=${offset}`);
    total = Number(data.total);
    for (const race of data.RaceTable.Races) for (const row of race.Results ?? race.QualifyingResults) {
      rows.push({ round: Number(race.round), name: `${row.Driver.givenName} ${row.Driver.familyName}`, team: row.Constructor.constructorId, pos: Number(row.position), grid: Number(row.grid), status: row.status, points: Number(row.points) });
    }
    await wait(400);
  }
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(rows));
  return rows;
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
      id: team.id, team: team.name, season: year, color: corrected(COLORS, team.id, year) ?? history.historicalTeamColor(team.name),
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

/** What these drivers were worth in this season, from their duels with team-mates and their points. */
async function seasonRatings(cards, year, levelOf) {
  const named = rows => rows.map(row => ({ ...row, name: DRIVER_NAMES[row.name] ?? row.name }));
  const races = named(await rounds(year, 'results')), points = new Map();
  // The qualifying results of the first years are not complete: the grid fills them in, where 0 is the pit lane.
  const qualified = new Map(named(await rounds(year, 'qualifying')).map(row => [`${row.round}|${row.name}`, row.pos]));
  const start = row => qualified.get(`${row.round}|${row.name}`) ?? (row.grid || 99), finished = row => /^Finished$|^\+|^Lapped$/.test(row.status);
  for (const row of races) points.set(row.name, (points.get(row.name) ?? 0) + row.points);
  const top = Math.max(...points.values());
  return cards.map(card => {
    const duels = new Map();
    for (const own of races.filter(row => row.name === card.name)) for (const mate of races.filter(row => row.round === own.round && row.team === own.team && row.name !== own.name)) {
      if (!duels.has(mate.name)) duels.set(mate.name, { level: levelOf(mate.name), grid: [0, 0], race: [0, 0] });
      const duel = duels.get(mate.name);
      if (start(own) !== start(mate)) duel.grid[start(own) < start(mate) ? 0 : 1]++;
      if (finished(own) && finished(mate)) duel.race[own.pos < mate.pos ? 0 : 1]++;
    }
    const rating = seasonRating({ level: card.rating, duels: [...duels.values()], points: points.get(card.name) ?? 0, top });
    return rating === card.rating ? card : { ...card, rating, before: card.rating };
  });
}

/** Where the drivers of the cards raced, and who really raced next to whom: in the same team in the same race. */
async function careersOf(drivers, teamNames) {
  const known = new Set(drivers.map(card => card.name)), careers = {}, mates = {};
  for (let year = FIRST; year <= LAST; year++) {
    const rows = (await rounds(year, 'results')).map(row => ({ ...row, name: DRIVER_NAMES[row.name] ?? row.name, team: teamNames.get(`${row.team}|${year}`) })).filter(row => known.has(row.name) && row.team);
    for (const { round, name, team } of rows) {
      const years = (careers[name] ??= {})[team] ??= [];
      if (!years.includes(year)) years.push(year);
      for (const mate of rows) if (mate.round === round && mate.team === team && mate.name > name) mates[`${name}|${mate.name}`] = team;
    }
  }
  return { careers, mates };
}

(async () => {
  const drivers = [], engines = [], principals = [], teamNames = new Map();
  for (let year = FIRST; year <= LAST; year++) {
    const engineCards = new Map();
    for (const { id, team, season: at, color, rating, engine, principal, drivers: names } of await season(year)) {
      const card = (name, value) => ({ name, team, season: at, rating: value, color });
      for (const name of names) drivers.push(card(name, driverRating(name, year)));
      teamNames.set(`${id}|${year}`, team);
      // An engine that several teams used is one card, which names the best of them. The others are in `teams`.
      const shared = engineCards.get(engine);
      if (shared) (shared.teams ??= []).push(team);
      else { engineCards.set(engine, card(engine, rating)); engines.push(engineCards.get(engine)); }
      principals.push(card(principal, rating));
      console.log(`${year} | ${team} | ${rating} | ${engine} | ${principal} | ${names.join(', ')}`);
    }
  }
  // A team-mate without a card that year counts for what he is on his other cards, or for a modest driver.
  const levels = new Map();
  for (const { name, season: at, rating } of drivers) levels.set(name, (levels.get(name) ?? new Map()).set(at, rating));
  const levelIn = year => name => {
    const known = levels.get(name), all = [...known?.values() ?? []];
    return known?.get(year) ?? (all.length ? all.reduce((sum, rating) => sum + rating, 0) / all.length : 78);
  };
  const rated = [];
  // The ratings of 2026 are those of the start grid of 2027, which follows the results already.
  for (let year = FIRST; year <= LAST; year++) { const cards = drivers.filter(card => card.season === year); rated.push(...year === 2026 ? cards : await seasonRatings(cards, year, levelIn(year))); }
  for (const card of rated.filter(card => Math.abs(card.rating - (card.before ?? card.rating)) >= 5)) console.log(`${card.season} ${card.name}: ${card.before} to ${card.rating}`);
  const { careers, mates } = await careersOf(drivers, teamNames), lines = facts => `{\n${Object.entries(facts).map(([key, value]) => `    ${JSON.stringify(key)}: ${JSON.stringify(value)},`).join('\n')}\n  }`;
  const list = cards => `[\n${cards.map(card => `    ${JSON.stringify(card)},`).join('\n')}\n  ]`;
  fs.writeFileSync(OUT, `import type { DraftCatalogue } from './draft-picks';

/** The cards of draft mode. Made by scripts/build-draft-catalogue.cjs: change that script, not this file. */
export const DRAFT_CATALOGUE: DraftCatalogue = {
  drivers: ${list(rated)},
  engines: ${list(engines)},
  principals: ${list(principals)},
  careers: ${lines(careers)},
  mates: ${lines(mates)},
};
`);
})().catch(error => { console.error(error.message); process.exitCode = 1; });
