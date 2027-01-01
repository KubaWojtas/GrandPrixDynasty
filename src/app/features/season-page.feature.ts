import { racePlace } from '../domain/leagues';
import { costsOf } from '../domain/league-seasons';
import type { Race } from '../app.models';
import type { AppComponent } from '../app.component';
import { raceCode } from '../domain/start-seasons';
import { capital, countWord, ordinalWord } from '../domain/words';
import { stable } from './dock.feature';

export type HistoryTab = 'reputation' | 'story' | 'records';
export type SeasonTile = { round: number; code: string; name: string; note: string; state: 'scored' | 'done' | 'next' | 'later' };
export type RaceWeekDay = { dateIso: string; date: string; kind: string; title: string; text: string; detail: string; choices: boolean };
export type ContractDate = { title: string; text: string };
export type TeamStandingRow = { position: number; name: string; fantasy: boolean; points: number; wins: number; color: string; percent: number };
export type DriverStandingRow = { position: number; name: string; team: string; own: boolean; points: number; color: string; percent: number; note?: string };
export type DuelSide = { name: string; ahead: number; points: number; best: string; percent: number };
export type SeasonEnd = {
  sub: string; moneyNote: string; facts: { label: string; value: string; note: string }[]; awards: { title: string; winner: string; detail: string }[]; money: { label: string; value: string; good?: boolean }[];
  drivers: { position: number; name: string; points: number; fantasy?: boolean; note?: string }[]; teams: { position: number; name: string; points: number; fantasy?: boolean }[];
};
export type RacePoints = { round: number; code: string; points: number; percent: number };

const longDate = (iso: string): string => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const points = (count: number, short = false): string => `${count} ${short ? 'pt' : 'point'}${count === 1 ? '' : 's'}`;

/**
 * What the Season pages show: the calendar strip, race week, contract dates and the standings.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class SeasonPageFeature {
  /** A paddock politics programme: once a season, between weekends, if affordable. */
  paddockActionLabel(this: AppComponent, action: { id: string; cost: number }): string {
    if (this.paddockPoliticsUsed.includes(`${this.seasonYear}:${action.id}`)) return 'Done this season';
    if (!this.paddockActionsAvailable) return 'Between weekends';
    if (this.careerBudget < action.cost) return 'Not enough money';
    return 'Start, ' + this.shortMoney(action.cost);
  }

  calendarHeadline(this: AppComponent): { title: string; sub: string } {
    if (this.seasonComplete) {
      const days = this.offseasonDaysRemaining;
      return { title: this.offseasonActive ? `New season in ${days} day${days === 1 ? '' : 's'}` : 'Season finished', sub: `All ${this.seasonRaceCount} races of ${this.seasonYear} are done` };
    }
    const days = this.calendarDaysUntilRaceWeekend, training = this.calendarTrainingDays;
    const raceDay = this.calendarDateIsoForRound(this.nextRound);
    return { title: `${this.raceLabel()} ${days === 0 ? 'this weekend' : `in ${days} day${days === 1 ? '' : 's'}`}`,
      sub: `${this.nextRace.circuit}${raceDay ? `, ${longDate(raceDay)}` : ''}. ${this.lowerLeague ? 'Sprint race on Saturday, feature race on Sunday' : `${capital(countWord(training))} training day${training === 1 ? '' : 's'} before this race`}` };
  }

  /** Every race of the season as a tile: your points when it is done, the date when it is not. */
  seasonTiles(this: AppComponent): SeasonTile[] {
    const done = this.completedRaces.length;
    return stable(this, 'season-tiles', this.calendar.map((race, i): SeasonTile => {
      const scored = this.completedRaces[i]?.fantasyPoints ?? 0, iso = this.calendarDateIsoForRound(i + 1);
      return { round: i + 1, code: raceCode(race.name), name: race.name,
        note: i < done ? points(scored, true) : iso ? this.shortDate(iso).replace('Sept', 'Sep') : '',
        state: i < done ? scored > 0 ? 'scored' : 'done' : i === done ? 'next' : 'later' };
    }));
  }

  raceWeek(this: AppComponent): RaceWeekDay[] {
    const words: Record<string, [string, string]> = {
      travel: ['Freight arrives', 'Parts and garage checks'],
      engineering: ['Engineering day', 'Debriefs and simulator'],
      sponsor: ['Sponsor day', 'A sponsor expects your team'],
      paddock: this.driverRivalry >= 60 ? ['Tension in the garage', 'Your drivers do not get on'] : ['Paddock meetings', 'Drivers and agents'],
      qualifying: ['Qualifying', 'Set up the car and tyres'],
      race: [`${this.nextRace.name} Grand Prix`, 'Race day'],
    };
    return stable(this, 'race-week', this.fiveDayAgenda.map(day => ({ dateIso: day.dateIso, date: `${day.dayLabel.slice(0, 3)} ${this.shortDate(day.dateIso)}`, kind: day.kind,
      title: words[day.kind][0], text: words[day.kind][1], detail: day.detail, choices: ['engineering', 'sponsor', 'paddock'].includes(day.kind) })));
  }

  /** Your own drivers first, then who joins you, then rival drivers in their last season, the best first. */
  contractDates(this: AppComponent): ContractDate[] {
    const ends = new Map<number, string[]>();
    for (const driver of this.fantasyDriverAssets.filter(item => !this.driverReleased(item))) {
      const year = this.contractState(driver).contractEndYear || this.seasonYear;
      ends.set(year, [...(ends.get(year) ?? []), this.driverName(driver)]);
    }
    const lastRace = this.calendarDateIsoForRound(this.seasonRaceCount);
    const own = [...ends].sort(([a], [b]) => a - b).map(([year, names]) => {
      const one = names.length === 1, whose = one ? 'His contract' : names.length === 2 ? 'Both contracts' : 'All contracts';
      return { title: names.join(' and '), text: year <= this.seasonYear ? `${whose} end${one ? 's' : ''} ${lastRace ? `on ${longDate(lastRace)}` : 'after this season'}.` : `${whose} run${one ? 's' : ''} until the end of ${year}.` };
    });
    const agreed = this.preContractAgreements.map(deal => ({ title: deal.driverName,
      text: deal.status === 'pending' ? `Joins you in ${deal.effectiveYear} for ${this.shortMoney(deal.annualSalary)} a year.` : deal.result || `The deal for ${deal.effectiveYear} is ${deal.status}.` }));
    const taken = new Set([...[...ends.values()].flat(), ...this.preContractAgreements.map(deal => deal.driverName)]);
    const free = this.careerDriverMarket.filter(driver => driver.currentTeam !== 'Free Agent' && driver.racesRemaining > 0 && driver.racesRemaining <= this.seasonRaceCount && !taken.has(driver.name))
      .sort((a, b) => b.rating - a.rating).map(driver => ({ title: `${driver.name}, ${driver.currentTeam}`, text: `Can sign with you for ${this.seasonYear + 1}.` }));
    return stable(this, 'contract-dates', [...own, ...agreed, ...free]);
  }

  driverFitnessNote(this: AppComponent, name: string): string {
    const health = this.driverHealthStatus(name), level = `level ${this.driverConditioningValue(name)} of 3`;
    return health ? `${health.condition === 'injury' ? 'Injured' : 'Ill'} for ${health.roundsRemaining} more race${health.roundsRemaining === 1 ? '' : 's'}, ${level}` : `Fit, ${level}`;
  }

  standingsHeadline(this: AppComponent): { title: string; sub: string } {
    const done = this.completedRaces.length, table = this.championshipStandings, at = table.findIndex(row => row.fantasy);
    if (!done || at < 0) return { title: 'Everyone on zero', sub: `The first race is ${this.lowerLeague ? `in ${racePlace(this.calendar[0].name)}` : `the ${this.calendar[0].name} Grand Prix`}` };
    const own = table[at], other = table[at ? at - 1 : 1], behind = at ? table[at + 1] : undefined;
    const gap = Math.abs(other.points - own.points);
    const back = behind ? own.points - behind.points : 0;
    return { title: `${capital(ordinalWord(at + 1))}. ${gap ? `${capital(countWord(gap))} ${at ? 'behind' : 'ahead of'}` : 'Level with'} ${other.name}`,
      sub: `${points(own.points)} after ${done} of ${this.seasonRaceCount} races${behind ? `. ${behind.name} ${back ? `is ${countWord(back)} point${back === 1 ? '' : 's'} back` : 'has the same points'}` : ''}` };
  }

  /** The bars in the header: your points in the last ten races. */
  pointsByRace(this: AppComponent): RacePoints[] {
    const races = this.completedRaces.slice(-10), most = Math.max(1, ...races.map(race => race.fantasyPoints));
    return stable(this, 'points-by-race', races.map(race => ({ round: race.round, code: raceCode(this.calendar[race.round - 1]?.name ?? race.name), points: race.fantasyPoints, percent: race.fantasyPoints / most * 100 })));
  }

  openRound(this: AppComponent, round: number): void {
    const race: Race | undefined = this.completedRaces.find(item => item.round === round);
    if (race) this.openRace(race);
  }

  teamStandingRows(this: AppComponent): TeamStandingRow[] {
    const table = this.championshipStandings, most = Math.max(1, table[0]?.points ?? 0);
    return stable(this, 'team-standing-rows', table.map((row, i) => ({ position: i + 1, name: row.name, fantasy: !!row.fantasy, points: row.points, wins: this.constructorWins(row.name, !!row.fantasy),
      color: this.teamColor(row.fantasy ? this.selectedCareerConstructorName : row.name), percent: row.points / most * 100 })));
  }

  /** The top eight and your own drivers, or everybody. */
  driverStandingRows(this: AppComponent, all = false): DriverStandingRow[] {
    const table = this.driverStandings, most = Math.max(1, table[0]?.points ?? 0);
    return stable(this, all ? 'driver-rows-all' : 'driver-rows', table.map((row, i): DriverStandingRow => {
      const own = !!row.fantasy || this.isMyDriver(row.name);
      return { position: i + 1, name: row.name, team: row.team, own, points: row.points, note: row.note, color: this.teamColor(own ? this.selectedCareerConstructorName : row.team), percent: row.points / most * 100 };
    }).filter(row => all || row.position <= 8 || row.own));
  }

  /** Your two drivers against each other: a car that finishes beats a car that retires. */
  teammateDuel(this: AppComponent): DuelSide[] | null {
    const names = this.regularRaceSeatAssets.map(seat => this.driverName(seat));
    if (names.length !== 2) return null;
    const places = this.completedRaces.map(race => names.map(name => {
      const result = (race.fantasyResults ?? []).find(item => item.name === name);
      return result && result.status !== 'DNF' && result.position > 0 ? result.position : Infinity;
    }));
    const ahead = [places.filter(([a, b]) => a < b).length, places.filter(([a, b]) => b < a).length];
    return stable(this, 'teammate-duel', names.map((name, i) => {
      const best = Math.min(...places.map(pair => pair[i]));
      return { name, ahead: ahead[i], points: this.driverStandings.find(row => row.name === name)?.points ?? 0, best: Number.isFinite(best) ? `P${best}` : 'No finish',
        percent: ahead[0] + ahead[1] ? ahead[i] / (ahead[0] + ahead[1]) * 100 : 50 };
    }));
  }

  seasonFacts(this: AppComponent): { label: string; value: string }[] {
    const best = this.analysisBestRace;
    const winner = this.driverStandings.map(row => ({ name: row.name, wins: this.driverWins(row.name, !!row.fantasy) })).sort((a, b) => b.wins - a.wins)[0];
    return stable(this, 'season-facts', [
      { label: 'Points per race', value: this.analysisAveragePoints.toFixed(1) },
      { label: 'Podiums', value: String(this.analysisPodiums) },
      { label: 'Best weekend', value: best && best.fantasyPoints > 0 ? `${this.calendar[best.round - 1]?.name ?? best.name} GP, ${points(best.fantasyPoints)}` : '–' },
      { label: 'Most wins', value: winner?.wins ? `${winner.name}, ${winner.wins}` : '–' },
      { label: 'Overtakes in all races', value: String(this.analysisTotalOvertakes) },
    ]);
  }

  /** The season-end overview: where you finished, the awards, the final tables and the money. */
  seasonEnd(this: AppComponent): SeasonEnd {
    const team = this.teamName || 'Your team', standing = this.finalFantasyStanding, champion = this.championshipStandings[0], best = this.bestFantasyFinish;
    const finished = this.completedRaces.some(race => (race.fantasyResults ?? []).some(result => result.status !== 'DNF' && result.position > 0));
    const races = this.completedRaces.length, bonus = this.seasonEndBonus;
    const place = standing?.position === 1 ? 'won the championship' : standing ? `finished ${ordinalWord(standing.position)}` : 'finished the season';
    return stable(this, 'season-end', {
      sub: `${team} ${place} with ${points(this.fantasyTotal)}`,
      facts: [
        { label: 'Final position', value: standing ? `P${standing.position}` : '–', note: `of ${this.championshipStandings.length} teams` },
        { label: 'Best finish', value: finished && best ? `P${best.position}` : '–', note: finished && best ? `${best.driverName}, round ${best.round}` : 'No car finished' },
        { label: 'Season points', value: String(this.fantasyTotal), note: `${races} races` },
      ],
      // The prizes of your own team were given at the awards evening.
      awards: this.seasonAwards.filter((_, i) => !this.careerStarted || i === 0 || i === 2).map((award, i) => ({ title: award.title, winner: award.winner.replace(/ Grand Prix$/, ' GP'), detail: i === 0 ? points(champion?.points ?? 0) : award.detail.replaceAll(' · ', ', ').replace('Round', 'round') })),
      drivers: this.careerHqDriverLeaderboard.filter(row => row.position <= 5 || row.fantasy),
      teams: this.finalConstructorRows,
      money: [
        { label: 'Income', value: this.shortMoney(this.seasonIncome) },
        { label: 'Expenses', value: this.shortMoney(this.seasonExpenses) },
        { label: 'Net', value: this.signedMoney(this.seasonNetChange), good: this.seasonNetChange >= 0 },
        ...(this.lowerLeague ? [] : [{ label: 'Championship bonus', value: this.shortMoney(bonus) }]),
      ],
      moneyNote: [bonus > 0 ? 'The bonus is paid.' : '', this.careerDismissed ? '' : this.lowerLeague ? `The owner lets you keep ${this.shortMoney(Math.min(costsOf(this.leagueState!.id).kept, this.careerBudget))} of what is left.` : `${this.shortMoney(this.careerBudget)} carries into next season.`].filter(Boolean).join(' '),
    });
  }
}
