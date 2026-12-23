import { historyKey, raceWinnerName, type ArchivedSeason, type DriverHistorySeason } from './driver-history';

export type DriverMoment = { year: number; text: string };

/** Short real biographies. A sentence with a year is left out of careers that start in or before that year. */
const BIOGRAPHIES: Record<string, (string | [number, string])[]> = {
  'Alex Albon': [
    'Born in London and raised in Suffolk, Albon races under the Thai flag. He was runner-up to Charles Leclerc in GP3 in 2016 and third in Formula 2 in 2018.',
    'He reached Formula 1 with Toro Rosso in 2019 and was promoted to Red Bull after twelve races. In 2020 he became the first Thai driver on a Formula 1 podium.',
    'He lost that seat for 2021, came back with Williams in 2022 and finished eighth in the championship in 2025.',
  ],
  'Arvid Lindblad': [
    'Born and raised in Virginia Water, England, to a Swedish father and a British Indian mother. He started karting at seven and joined the Red Bull Junior Team in 2021.',
    'He won the Macau F4 race in 2023 and took the Formula Regional Oceania title. In 2025 he became the youngest race winner in Formula 2.',
    [2026, 'He made his Formula 1 debut with Racing Bulls in 2026, aged 18, and finished eleventh in the championship.'],
  ],
  'Carlos Sainz': [
    'Born in Madrid, the son of two-time World Rally Champion Carlos Sainz. He won Formula Renault 3.5 in 2014 as a Red Bull junior.',
    'He made his Formula 1 debut with Toro Rosso in 2015 next to Max Verstappen, then drove for Renault and McLaren.',
    'At Ferrari he won four races, the first at Silverstone in 2022. Lewis Hamilton took his seat for 2025, and Sainz put Williams back on the podium that year.',
  ],
  'Charles Leclerc': [
    'Born and raised in Monte Carlo. He won GP3 in 2016 and Formula 2 in 2017, both in his first season.',
    'After one year at Sauber he joined Ferrari in 2019, where he won in Belgium and then at Monza. Italian media call him "il Predestinato", the chosen one.',
    'He was runner-up in the 2022 championship, and in 2024 he became the first driver from Monaco in 93 years to win the Monaco Grand Prix.',
    [2026, 'In 2026 he won the British Grand Prix and finished sixth in the championship.'],
  ],
  'Esteban Ocon': [
    'Born and raised in Normandy in a working-class family. He won the European Formula 3 title in 2014, ahead of Max Verstappen, and GP3 in 2015.',
    'He made his Formula 1 debut with Manor in 2016. After two seasons at Force India he spent 2019 on the sidelines as a Mercedes reserve.',
    'He won the 2021 Hungarian Grand Prix with Alpine and moved to Haas for 2025.',
    [2026, 'He left Haas before the end of the 2026 season.'],
  ],
  'Fernando Alonso': [
    'Born and raised in Oviedo, Alonso started karting as a child and reached Formula 1 with Minardi in 2001, aged 19.',
    'With Renault he was world champion in 2005 and 2006, the first from Spain. With Ferrari he was runner-up three times, twice by four points or fewer.',
    'He left Formula 1 after 2018, won the 24 Hours of Le Mans twice and the World Endurance Championship, and came back in 2021. He joined Aston Martin in 2023.',
  ],
  'Franco Colapinto': [
    'Born and raised in Pilar, near Buenos Aires. He won the Spanish F4 title in 2019 and also raced sports cars before Formula 3 and Formula 2.',
    'Williams gave him his Formula 1 debut at Monza in 2024, the first Argentine in the sport since 2001. He scored points in his second race.',
    'He joined Alpine as a reserve for 2025 and took over a race seat after six rounds.',
    [2026, 'In 2026 he finished twelfth in the championship with Alpine.'],
  ],
  'Gabriel Bortoleto': [
    'Born and raised in Osasco, Brazil, and a protégé of Fernando Alonso.',
    'He won Formula 3 in 2023 and Formula 2 in 2024, both at the first attempt. At Monza in 2024 he won a Formula 2 race from last on the grid.',
    'He made his Formula 1 debut with Sauber in 2025, the year before the team became Audi.',
  ],
  'George Russell': [
    'Born in King\'s Lynn, England. He won GP3 in 2017 and Formula 2 in 2018 as a Mercedes junior, beating Lando Norris to the second title.',
    'He spent three seasons at Williams from 2019. In 2020 he stood in for Lewis Hamilton at Mercedes in Bahrain and led the race.',
    'Mercedes gave him a full seat in 2022, and he took his first win in São Paulo that year.',
    [2026, 'In 2026 he won three races and finished third in the championship, behind teammate Kimi Antonelli.'],
  ],
  'Isack Hadjar': [
    'Born and raised in Paris in an Algerian family. He was runner-up to Gabriel Bortoleto in Formula 2 in 2024; French media call him "le Petit Prost".',
    'His Formula 1 debut with Racing Bulls in Australia in 2025 ended in a crash on the formation lap. Later that season he was on the podium in the Netherlands.',
    [2026, 'Red Bull promoted him for 2026. He took his first pole position in Abu Dhabi and finished eighth in the championship.'],
  ],
  'Kimi Antonelli': [
    'Born and raised in Bologna, the son of sports car driver Marco Antonelli. He has been a Mercedes junior since 2019.',
    'He won the Italian and German F4 titles in 2022 and the European Formula Regional title in 2023.',
    'In 2025, aged 18, he replaced Lewis Hamilton at Mercedes and finished on the podium in Canada.',
    [2026, 'In 2026 he won ten races and became the youngest world champion ever, aged 20, and the first Italian champion in 73 years.'],
  ],
  'Lance Stroll': [
    'Born and raised in Montreal, the son of businessman Lawrence Stroll, who owns the Aston Martin team. He won the European Formula 3 title in 2016.',
    'He made his Formula 1 debut with Williams in 2017, aged 18, and was on the podium in Azerbaijan that year.',
    'He moved to Racing Point, now Aston Martin, in 2019. In 2020 he took pole position in the wet in Turkey.',
  ],
  'Lando Norris': [
    'Born in Bristol to an English father and a Belgian mother. He was karting world champion in 2014, won the European Formula 3 title in 2017 and was second in Formula 2 in 2018.',
    'He has been with McLaren since his Formula 1 debut in 2019. His first win came in Miami in 2024.',
    'In 2025 he won seven races and became world champion, after a title fight with Max Verstappen and teammate Oscar Piastri.',
    [2026, 'Reliability problems ended his title defence in 2026: he won three races and finished fourth.'],
  ],
  'Lewis Hamilton': [
    'Born and raised in Stevenage, England. McLaren signed him to its junior programme when he was 13.',
    'He won four races in his first season, 2007, and the title a year later on the last lap of the last race. At Mercedes he won six more titles between 2014 and 2020.',
    'His seven titles equal the record of Michael Schumacher, and nobody has won more races. He moved to Ferrari in 2025.',
    [2026, 'In 2026 he took his first Grand Prix win for Ferrari and finished fifth in the championship.'],
  ],
  'Liam Lawson': [
    'Born in Hastings, New Zealand, and a Red Bull junior since 2019. He was second in the DTM in 2021, third in Formula 2 in 2022 and second in Super Formula in 2023.',
    'He made his Formula 1 debut in 2023 as a stand-in for the injured Daniel Ricciardo at AlphaTauri.',
    'Red Bull gave him a seat for 2025 but moved him back to Racing Bulls after two rounds.',
    [2026, 'In 2026 he had his best season so far: ninth in the championship with 91 points.'],
  ],
  'Max Verstappen': [
    'Born in Hasselt, Belgium, the son of Formula 1 driver Jos Verstappen and kart racer Sophie Kumpen. He went from karting to Formula 1 with only one season of Formula 3 in between.',
    'In 2015, aged 17, he became the youngest driver in Formula 1. A year later he won his first race for Red Bull in Spain, the youngest winner ever.',
    'He was world champion four times in a row from 2021 to 2024 and won 19 races in 2023 alone.',
    [2026, 'He was runner-up in 2025 and again in 2026.'],
  ],
  'Nico Hülkenberg': [
    'Born and raised in Emmerich am Rhein, Germany. He won the GP2 title in 2009, in his first season.',
    'He took pole position in Brazil in 2010, his first Formula 1 season, and won the 24 Hours of Le Mans with Porsche in 2015.',
    'He lost his seat after 2019 and returned full-time with Haas in 2023. His first podium came at Silverstone in 2025, after a record 239 starts.',
  ],
  'Oliver Bearman': [
    'Born and raised in Chelmsford, England. He won the Italian and German F4 titles in 2021 and joined the Ferrari academy.',
    'In 2024, aged 18, he replaced Carlos Sainz in Saudi Arabia and became the youngest driver to race for Ferrari in Formula 1.',
    'He got a full seat at Haas in 2025 and finished thirteenth in the championship.',
  ],
  'Oscar Piastri': [
    'Born and raised in Melbourne, where he raced radio-controlled cars before karts. He won Formula Renault, Formula 3 and Formula 2 in three successive years.',
    'He joined McLaren in 2023 after a contract dispute with Alpine. His first win came in Hungary in 2024.',
    'In 2025 he won seven races and finished third in the title fight.',
    [2026, 'In 2026 he did not win a race and finished seventh in the championship.'],
  ],
  'Pierre Gasly': [
    'Born and raised in Normandy. He won the GP2 title in 2016 as a Red Bull junior.',
    'He made his Formula 1 debut with Toro Rosso in 2017. Red Bull promoted him for 2019 but sent him back after twelve races.',
    'He won the 2020 Italian Grand Prix with AlphaTauri and moved to Alpine in 2023.',
    [2026, 'He took his first pole position at Monza in 2026 and finished tenth in the championship.'],
  ],
  'Rafael Câmara': [
    'Born and raised in Pernambuco, Brazil, and a member of the Ferrari academy since 2022.',
    'He won the European Formula Regional title in 2024 and Formula 3 in 2025, in his first season.',
    [2026, 'He was leading Formula 2 when Haas gave him his Formula 1 debut in São Paulo in 2026.'],
  ],
  'Sergio Pérez': [
    'Born and raised in Guadalajara, Mexico, and better known as Checo. He was second in GP2 in 2010.',
    'He made his debut with Sauber in 2011. His first win came in 2020 at the Sakhir Grand Prix with Racing Point, after he had been last on the first lap.',
    'At Red Bull he won five more races and was runner-up to Max Verstappen in 2023. He left after 2024 and sat out the 2025 season.',
  ],
  'Valtteri Bottas': [
    'Born and raised in Nastola, Finland. He won the GP3 title in 2011.',
    'He made his debut with Williams in 2013. At Mercedes, from 2017, he won ten races and was runner-up to Lewis Hamilton in 2019 and 2020.',
    'He drove for Alfa Romeo and Sauber from 2022 to 2024 and was a Mercedes reserve in 2025.',
  ],
  'Yuki Tsunoda': [
    'Born in Sagamihara, Japan, and supported by Honda since 2016. He was third in Formula 2 in 2020, in his first season.',
    'He made his Formula 1 debut with AlphaTauri in 2021 and finished fourth in Abu Dhabi that year.',
    'Red Bull promoted him two rounds into 2025, but gave his seat to Isack Hadjar for the next season.',
  ],
};

/** Each driver's first real win (Jolpica F1): year, race, team. */
const FIRST_WINS: Record<string, [number, string, string]> = {
  'Fernando Alonso': [2003, 'Hungarian GP', 'Renault'],
  'Kimi Antonelli': [2026, 'Chinese GP', 'Mercedes'],
  'Valtteri Bottas': [2017, 'Russian GP', 'Mercedes'],
  'Pierre Gasly': [2020, 'Italian GP', 'AlphaTauri'],
  'Lewis Hamilton': [2007, 'Canadian GP', 'McLaren'],
  'Charles Leclerc': [2019, 'Belgian GP', 'Ferrari'],
  'Max Verstappen': [2016, 'Spanish GP', 'Red Bull Racing'],
  'Lando Norris': [2024, 'Miami GP', 'McLaren'],
  'Esteban Ocon': [2021, 'Hungarian GP', 'Alpine'],
  'Sergio Pérez': [2020, 'Sakhir GP', 'Racing Point'],
  'Oscar Piastri': [2024, 'Hungarian GP', 'McLaren'],
  'George Russell': [2022, 'São Paulo GP', 'Mercedes'],
  'Carlos Sainz': [2022, 'British GP', 'Ferrari'],
};

/** Teams that only changed their name: staying there is not a move. */
const SAME_TEAM: Record<string, string> = {
  AlphaTauri: 'Toro Rosso', 'Racing Bulls': 'Toro Rosso', Alpine: 'Renault',
  'Racing Point': 'Force India', 'Aston Martin': 'Force India', 'Alfa Romeo': 'Sauber', Audi: 'Sauber',
};
const lineage = (team: string) => SAME_TEAM[team] ?? team;
const byKey = <T>(record: Record<string, T>) => new Map(Object.entries(record).map(([name, value]) => [historyKey(name), value]));
const BIOGRAPHY_BY_KEY = byKey(BIOGRAPHIES);
const FIRST_WIN_BY_KEY = byKey(FIRST_WINS);

const joined = (items: (string | number)[]) => items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
export const raceLabel = (name: string) => /\bGP\b|Grand Prix/i.test(name) ? name : `${name} GP`;

export function hasRealBiography(name: string): boolean { return BIOGRAPHY_BY_KEY.has(historyKey(name)); }

/** The real story up to the start of the career; empty for drivers the game invents. */
export function realBiography(name: string, careerStart: number): string[] {
  return (BIOGRAPHY_BY_KEY.get(historyKey(name)) ?? []).flatMap(line => typeof line === 'string' ? [line] : line[0] < careerStart ? [line[1]] : []);
}

/** The debut and every change of team. A team that changed its name is still the same team. */
function teamMoments(history: readonly DriverHistorySeason[]): DriverMoment[] {
  const moments: DriverMoment[] = [];
  const raced = new Map<string, string>();
  let previous: string[] = [];
  for (const season of history) {
    const teams = season.team.split(' / ');
    for (const team of teams) {
      const line = lineage(team);
      const old = raced.get(line);
      if (!raced.size) moments.push({ year: season.year, text: `Formula 1 debut with ${team}` });
      else if (!old) moments.push({ year: season.year, text: `First race for ${team}` });
      else if (!previous.includes(line)) moments.push({ year: season.year, text: `Returned to ${team}${old === team ? '' : `, formerly ${old}`}` });
      raced.set(line, team);
    }
    previous = teams.map(lineage);
  }
  return moments;
}

/** Debut, team changes, first win and titles, newest first. `races` are the races of the running season. */
export function careerMoments(
  name: string, history: readonly DriverHistorySeason[], careerStart: number,
  archive: readonly ArchivedSeason[], races: readonly { name: string; winner: string }[], currentYear: number,
): DriverMoment[] {
  const moments = teamMoments(history);
  const real = FIRST_WIN_BY_KEY.get(historyKey(name));
  if (real && real[0] < careerStart) moments.push({ year: real[0], text: `First win: ${real[1]}, with ${real[2]}` });
  else {
    const played = [...archive].sort((a, b) => a.year - b.year)
      .flatMap(season => (season.raceResults ?? []).map(race => ({ year: season.year, name: race.name, winner: race.winner })));
    const first = [...played, ...races.map(race => ({ year: currentYear, name: race.name, winner: race.winner }))].find(race => raceWinnerName(race.winner) === name);
    if (first) moments.push({ year: first.year, text: `First win: ${raceLabel(first.name)}` });
  }
  for (const season of history) if (season.position === 1 && !season.running) moments.push({ year: season.year, text: `World champion with ${season.team}` });
  // Within one year the moments were added oldest first, so the later one goes on top.
  return moments.map((moment, index) => ({ moment, index }))
    .sort((a, b) => b.moment.year - a.moment.year || b.index - a.index).map(item => item.moment);
}

/** What happened in the game itself, in at most four sentences. */
export function playedStory(history: readonly DriverHistorySeason[], careerStart: number): string[] {
  const played = history.filter(season => season.year >= careerStart);
  if (!played.length) return [];
  const story = teamMoments(history).filter(moment => moment.year >= careerStart).slice(-2).map(moment => `${moment.text} in ${moment.year}.`);
  const titles = played.filter(season => season.position === 1 && !season.running).map(season => season.year);
  const wins = played.reduce((sum, season) => sum + season.wins, 0);
  if (titles.length) story.push(`World champion in ${joined(titles)}.`);
  if (wins) story.push(`${wins} race win${wins === 1 ? '' : 's'} since the start of ${played[0].year}.`);
  return story;
}
