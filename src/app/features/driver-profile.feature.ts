import type { AppComponent } from '../app.component';
import type { CareerMarketDriver } from '../app.models';
import { compareGroups, compareVerdicts, type CompareColumn, type CompareGroup } from '../domain/driver-compare';
import { careerMoments, playedStory, realBiography, type DriverMoment } from '../domain/driver-biography';
import { careerStartYear, driverHistory, historyTotals, type DriverHistorySeason } from '../domain/driver-history';
import { injuryName, injuryOutcome } from '../domain/driver-injuries';
import { driverSeasonStats, estimatedAttribute, type DriverSeasonStats } from '../domain/driver-profile';
import { DRIVER_TYPES } from '../domain/driver-types';
import { homeCountry } from '../domain/home-crowd';
import type { DriverTraitsView } from './driver-traits.feature';

export type DriverProfileView = {
  name: string; team: string; age: number; /** '' when unknown. */ country: string; rating: number; potential: string; type: string; typeSummary: string; traits: DriverTraitsView;
  own: boolean; exact: boolean;
  attributes: { label: string; value: number }[];
  /** The same skills, strongest first. */
  skills: { label: string; value: number }[];
  /** Place in the drivers' championship, or null before he has raced. */
  seasonPlace: number | null;
  season: DriverSeasonStats;
  history: DriverHistorySeason[]; f1Seasons: number; totals: { titles: number; wins: number; points: number }; biography: string[]; moments: DriverMoment[];
  contract: { label: string; value: string }[]; health: string;
  injuries: { date: string; title: string; outcome: string; recovering: boolean }[]; racesMissed: number; weakSpot: { detail: string; count: number } | null;
  market: CareerMarketDriver | null;
  /** Salary a year (or what a free agent asks) and when the contract ends, for the comparison. */
  salary: number | null; salaryAsked: boolean; contractUntil: string;
};

/** The Compare tab: the profiled driver first, then your drivers (or his teammate when he drives for you). */
export type DriverCompareView = { columns: CompareColumn[]; groups: CompareGroup[]; verdicts: string[] };

/**
 * A profile for any driver on the grid, in the market or in the academy, opened by clicking a name or from search.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class DriverProfileFeature {
  openDriverProfile(this: AppComponent, name: string): void { if (!name) return; this.teamProfileName = ''; this.staffProfileId = ''; this.driverProfileName = name; this.driverProfileTab = 'overview'; this.commandPaletteOpen = false; }
  /** Every driver whose name can be clicked; the profile on the screen does not link to itself. */
  driverNamesInGame(this: AppComponent): string[] {
    const names = new Set([
      ...this.constructors.flatMap(team => team.drivers.map(driver => driver.name)), ...this.fantasyDriverAssets.map(asset => asset.displayName || asset.name),
      ...this.careerDriverMarket.map(driver => driver.name), ...this.academyRoster.map(driver => driver.name), ...Object.keys(this.driverCareerProfiles),
    ]);
    names.delete(this.driverProfileName);
    return [...names];
  }
  closeDriverProfile(this: AppComponent): void { this.driverProfileName = ''; }

  /** The real story, then what happened in this career, then the driving style. Never mentions hidden potential. */
  driverBiography(this: AppComponent, name: string, age: number, team: string, history: DriverHistorySeason[], careerStart: number): string[] {
    const real = realBiography(name, careerStart);
    const home = team === 'Free Agent' ? 'without a team' : team === 'Academy' ? 'in an academy' : team === 'Retired' ? 'retired' : `with ${team}`;
    const intro = real.length ? real : [`${name} is ${age} years old and ${home}.${history.length ? '' : ' A first Formula 1 race is still to come.'}`];
    const played = playedStory(history, careerStart);
    const type = DRIVER_TYPES[this.driverType(name)];
    const style = this.driverType(name) === 'complete' ? 'an all-rounder without a clear weak spot.' : `${type.label.toLowerCase()}. Strong points: ${type.strong}. Weak points: ${type.weak}.`;
    return [...intro, ...(played.length ? [`In this career: ${played.join(' ')}`] : []), `Driving style: ${style}`];
  }

  driverProfileView(this: AppComponent): DriverProfileView | null {
    return this.driverProfileName ? this.driverProfileFor(this.driverProfileName) : null;
  }

  /** The profiled driver next to your own drivers, or only the one named in `against`, so you see at once whether he would be an upgrade. */
  driverCompareView(this: AppComponent, name: string, against = ''): DriverCompareView | null {
    const subject = this.driverProfileFor(name);
    const own = this.fantasyDriverAssets.map(asset => asset.displayName || asset.name).filter(item => item !== name && (!against || item === against));
    if (!own.length) return null;
    const column = (view: DriverProfileView): CompareColumn => ({
      name: view.name, team: view.team, own: view.own, exact: view.exact, rating: view.rating, age: view.age, potential: view.potential, type: view.type,
      skills: view.attributes.map(skill => skill.value),
      points: view.season.points, wins: view.season.wins, podiums: view.season.podiums, averageFinish: view.season.averageFinish,
      titles: view.totals.titles, careerWins: view.totals.wins, seasons: view.f1Seasons,
      salary: view.salary, salaryLabel: view.salaryAsked ? 'Asking' : 'Salary', contractUntil: view.contractUntil,
    });
    const columns = [column(subject), ...own.map(other => column(this.driverProfileFor(other)))];
    const money = (amount: number) => this.shortMoney(amount);
    return { columns, groups: compareGroups(columns, subject.attributes.map(skill => skill.label), money), verdicts: compareVerdicts(columns[0], columns.slice(1), money) };
  }

  driverProfileFor(this: AppComponent, name: string): DriverProfileView {
    const own = this.fantasyDriverAssets.find(asset => (asset.displayName || asset.name) === name) ?? null;
    const info = this.driverComparisonInfo(name);
    const market = this.careerDriverMarket.find(driver => driver.name === name) ?? null;
    const absence = this.rivalAbsence(name);
    const standing = this.driverStandings.find(row => row.name === name);
    const career = this.driverCareerProfile(name);
    const rating = own?.rating ?? info?.rating ?? market?.rating ?? career.retiredRating ?? 60;
    const team = own ? this.selectedCareerConstructorName : info?.team ?? absence?.team ?? market?.currentTeam ?? (career.retired ? 'Retired' : undefined) ?? standing?.team ?? 'Unknown';
    const profile = this.driverAttributeProfile(name, rating, market?.potential);
    const report = market ? this.driverScoutReports[market.id] : undefined;
    // Your own drivers and your academy are measured every day; anyone else is exact only after a full scout report.
    const measured = !!own || team === 'Academy' || (report?.level === 'full' && !!report.attributeRatings);
    const attributes = this.driverAttributeDefinitions.map(stat => {
      const value = report?.attributeRatings?.[stat.key] ?? profile.attributes[stat.key];
      return { label: stat.label, value: measured ? Math.round(value) : estimatedAttribute(value) };
    });
    const contract: { label: string; value: string }[] = [];
    const runsUntil = (seasons: number) => seasons <= 1 ? `End of ${this.seasonYear} (this season)` : `End of ${this.seasonYear + seasons - 1} (${seasons} seasons)`;
    let salary: number | null = null, salaryAsked = false, contractUntil = '–';
    if (own) {
      const state = this.contractState(own);
      salary = state.annualSalary; contractUntil = runsUntil(this.contractYearsRemaining(own)).replace(/ \(.*\)$/, '');
      contract.push(
        { label: 'Team', value: team },
        { label: 'Runs until', value: runsUntil(this.contractYearsRemaining(own)) },
        { label: 'Salary', value: `${this.shortMoney(state.annualSalary)} a year` },
        { label: 'Role', value: state.role === 'number-one' ? 'Number one driver' : state.role === 'number-two' ? 'Support driver' : 'Equal status' },
      );
      if (this.departureAccepted(own)) contract.push({ label: 'Future', value: 'Leaves after the season' });
      if (state.contractOption && state.contractOption !== 'none') contract.push({ label: 'Option', value: this.optionLabel(state.contractOption) });
      if (state.performanceClause) contract.push({ label: 'Performance clause', value: 'The team may end it if he falls far behind his teammate' });
      if (state.buyoutPrice) contract.push({ label: 'Buyout price', value: this.shortMoney(state.buyoutPrice) });
    } else if (market?.currentTeam === 'Free Agent') {
      // A free agent earns nothing: the market salary is what the driver asks for.
      salary = market.annualSalary; salaryAsked = true; contractUntil = 'Free agent';
      contract.push(
        { label: 'Team', value: 'None, free agent' },
        { label: 'Asking salary', value: `About ${this.shortMoney(market.annualSalary)} a year` },
        { label: 'Signing bonus', value: `About ${this.shortMoney(this.driverMarketSigningBonus(market))}` },
      );
    } else if (market && market.currentTeam !== 'Retired') {
      salary = market.annualSalary; contractUntil = runsUntil(Math.ceil(Math.max(0, market.racesRemaining) / Math.max(1, this.seasonRaceCount))).replace(/ \(.*\)$/, '');
      contract.push(
        { label: 'Team', value: market.currentTeam },
        { label: 'Runs until', value: runsUntil(Math.ceil(Math.max(0, market.racesRemaining) / Math.max(1, this.seasonRaceCount))) },
        { label: 'Salary', value: `About ${this.shortMoney(market.annualSalary)} a year` },
      );
    }
    if (career.retired && career.retiredYear) {
      contractUntil = 'Retired';
      contract.push({ label: 'Stopped racing', value: `After ${career.retiredYear}` });
      const now = this.secondCareerLine(career);
      if (now) contract.push({ label: 'Now', value: now });
    }
    if (own || (market && market.currentTeam !== 'Retired')) {
      contract.push({ label: 'Agent', value: `${({ relationship: 'Values loyalty', 'hard-bargain': 'Hard bargainer', pragmatic: 'Pragmatic', 'ambition-first': 'Ambition first' } as Record<string, string>)[this.driverAgentProfile(name).style] ?? 'Agent'} · takes ${this.agentCommissionPct(name)}% on signing` });
      const sponsor = this.driverPersonalSponsor(name);
      if (sponsor) contract.push({ label: 'Personal sponsor', value: `Brings ${this.shortMoney(sponsor)} a season` });
    }
    const season = driverSeasonStats(name, this.completedRaces);
    const history = driverHistory(name, this.allMySeasons, this.seasonYear);
    if (season.starts && !history.some(row => row.year === this.seasonYear)) {
      const place = this.driverStandings.findIndex(row => row.name === name);
      history.push({ year: this.seasonYear, team, position: place < 0 ? null : place + 1, points: season.points, wins: season.wins, running: !this.seasonComplete, ...(this.leagueState ? { league: this.leagueState.id } : {}) });
    }
    const age = info?.age ?? career.age;
    // Titles, wins and his story are about F1. Seasons in a lower league only show in the table.
    const f1History = history.filter(row => !row.league), f1Archive = this.allMySeasons.filter(row => !row.league);
    const careerStart = careerStartYear(this.allMySeasons, this.seasonYear);
    const events = this.driverCareerMilestones(name).filter(item => item.event === 'retirement' || item.achievement === 'Comeback' || item.achievement === 'Paddock rivalry').map(item => ({ year: item.year, text: item.summary }));
    const moments = [...events, ...careerMoments(name, f1History, careerStart, f1Archive, this.leagueState ? [] : this.completedRaces, this.seasonYear)].sort((a, b) => b.year - a.year);
    const injuries = this.driverInjuries.filter(record => record.driver === name), recovering = this.isRecovering(name);
    const status = this.driverHealthStatus(name), health = status ?? (absence ? { condition: injuries[0]?.condition ?? 'injury', roundsRemaining: absence.roundsRemaining } : null);
    return {
      name, team, age, country: homeCountry(name), rating,
      potential: own || team === 'Academy' ? String(profile.potential) : this.driverComparisonPotentialLabel(name),
      type: this.driverTypeLabel(name), typeSummary: this.driverTypeSummary(name), traits: this.driverTraitsView(name, !!own),
      own: !!own, exact: measured, attributes, skills: [...attributes].sort((a, b) => b.value - a.value),
      seasonPlace: season.starts && standing ? this.driverStandings.findIndex(row => row.name === name) + 1 : null,
      season, history: history.slice().reverse(), f1Seasons: f1History.length, totals: historyTotals(f1History), moments,
      biography: this.driverBiography(name, age, team, f1History, careerStart),
      contract, health: health ? `${health.condition === 'illness' ? 'Ill' : 'Injured'}, out ${health.roundsRemaining} race${health.roundsRemaining === 1 ? '' : 's'}` : '',
      injuries: injuries.map((record, index) => ({
        date: record.date ? this.shortDate(record.date, true) : String(record.year),
        title: `${injuryName(record)[0].toUpperCase()}${injuryName(record).slice(1)}, ${record.race}`,
        outcome: injuryOutcome(record, recovering && index === 0), recovering: recovering && index === 0,
      })),
      weakSpot: this.recurringInjury(name),
      racesMissed: injuries.reduce((sum, record) => sum + record.missed, 0),
      market: !own && market && market.currentTeam !== 'Retired' ? market : null,
      salary, salaryAsked, contractUntil,
    };
  }

  manageDriverFromProfile(this: AppComponent, name: string): void { this.closeDriverProfile(); this.navigateDock('team', 'drivers'); this.openDriverPage(name); }
  talkToDriverFromProfile(this: AppComponent, driver: CareerMarketDriver): void { this.closeDriverProfile(); this.navigateDock('team', 'market'); this.startMarketNegotiation(driver); }
}
