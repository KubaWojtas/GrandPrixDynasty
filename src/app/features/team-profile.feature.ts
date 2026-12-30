import { signedSeconds } from '../domain/car-seconds';
import { MANAGER_STATS, strongestText, styleName, totalPoints } from '../domain/manager';
import type { AppComponent } from '../app.component';
import { realTeamRecord, type RealTeam } from '../domain/team-history';

type Fact = { label: string; value: string };
type Person = { name: string; role: string; rating: number; staffId?: string };
type PlayedSeason = { year: number; position: number | null; points: number; wins: number; running: boolean };

export type TeamProfileView = {
  name: string; color: string; own: boolean;
  /** The car's lap time to the best car, and reliability, as on the grid now. */
  gap: string; reliability: number;
  /** "P3 · 210 points" this season, or a line saying the season has not started. */
  standing: string;
  /** Place and points this season; the place is null before the first race. */
  position: number | null; points: number;
  overview: Fact[];
  /** The plan and the board, in words; empty for your own team. */
  plan: Fact[];
  /** Who leads the team; null for your own team when the career has no manager. */
  principal: { name: string; about: string; stats: { name: string; value: number }[] } | null;
  drivers: Person[]; staff: Person[];
  money: Fact[]; sponsors: string[];
  real: RealTeam | null;
  /** Titles and wins from the real history plus everything played in this career. */
  totals: { constructorsTitles: number; driversTitles: number; wins: number };
  /** Seasons played in this career, newest first. */
  seasons: PlayedSeason[];
  /** What the team means to you: your team, your rival, a job offer, how you compare. */
  you: string[];
};

/**
 * A profile for any team on the grid, opened by clicking a team name. Tabs: Overview, Drivers and staff,
 * Money and sponsors, and History and you.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class TeamProfileFeature {
  openTeamProfile(this: AppComponent, name: string): void {
    if (!name || !this.constructors.some(team => team.name === name)) return;
    // One popup at a time.
    this.driverProfileName = ''; this.staffProfileId = '';
    this.teamProfileName = name; this.teamProfileTab = 'overview'; this.commandPaletteOpen = false;
  }
  closeTeamProfile(this: AppComponent): void { this.teamProfileName = ''; }

  /** Every team on the grid; the profile on the screen does not link to itself. */
  teamNamesInGame(this: AppComponent): string[] { return this.constructors.map(team => team.name).filter(name => name !== this.teamProfileName); }
  /** A clicked name: a team opens the team profile, anything else is a driver. */
  openNameLink(this: AppComponent, name: string): void { if (this.isTeamOnGrid(name)) this.openTeamProfile(name); else this.openDriverProfile(name); }
  /** True when a team of that name races on the grid, so its name can open a profile. */
  isTeamOnGrid(this: AppComponent, name: string): boolean { return this.constructors.some(team => team.name === name); }
  /** True for the team you manage. */
  isOwnTeam(this: AppComponent, name: string): boolean { return this.careerStarted && (name === this.selectedCareerConstructorName || name === this.teamName); }

  /** Position, points and wins in every finished season of this career, then the season now. */
  teamPlayedSeasons(this: AppComponent, name: string, own: boolean): PlayedSeason[] {
    const seasons = this.careerSeasonHistory.slice().sort((a, b) => a.year - b.year).map(season => {
      // The archived table has the real teams; your own team is placed by its final position.
      const rows = (season.constructorStandings ?? []).filter(row => row.name !== this.selectedCareerConstructorName).slice().sort((a, b) => b.points - a.points);
      const index = rows.findIndex(row => row.name === name), mine = season.finalPosition;
      const position = own ? mine : index < 0 ? null : index + 1 + (mine && mine <= index + 1 ? 1 : 0);
      const wins = (season.raceResults ?? []).filter(race => own ? !!race.winnerTeam && (race.winnerTeam === this.teamName || race.winnerTeam.includes('(Your Team)')) : race.winnerTeam === name).length;
      return { year: season.year, position, points: own ? season.teamPoints : index >= 0 ? rows[index].points : 0, wins, running: false };
    });
    if (this.careerStarted && this.completedRaces.length && !this.careerSeasonHistory.some(season => season.year === this.seasonYear)) {
      const index = this.championshipStandings.findIndex(row => own ? !!row.fantasy : !row.fantasy && row.name === name);
      seasons.push({ year: this.seasonYear, position: index >= 0 ? index + 1 : null, points: index >= 0 ? this.championshipStandings[index].points : 0, wins: this.constructorWins(name, own), running: true });
    }
    return seasons;
  }

  teamProfileView(this: AppComponent): TeamProfileView | null {
    const name = this.teamProfileName, team = this.constructors.find(item => item.name === name);
    if (!team) return null;
    const own = this.isOwnTeam(name), money = (value: number) => this.shortMoney(value);
    const index = this.championshipStandings.findIndex(row => own ? !!row.fantasy : !row.fantasy && row.name === name);
    const row = index >= 0 ? this.championshipStandings[index] : null;
    const standing = this.completedRaces.length && row ? `P${index + 1} · ${row.points} point${row.points === 1 ? '' : 's'}` : `The ${this.seasonYear} season has not started yet`;
    const speed = this.carGrid().find(car => car.name === (own ? this.selectedCareerConstructorName : name));
    const real = realTeamRecord(name, this.startSeason);
    const card = own ? null : this.rivalPaddockCards.find(item => item.name === name) ?? null;
    const intel = own ? null : this.rivalTeamIntelligence.find(item => item.name === name) ?? null;
    const strategy = own ? null : this.rivalTeamStrategyProfiles.find(item => item.name === name) ?? null;

    const overview: Fact[] = [
      { label: 'This season', value: standing },
      { label: 'Wins this season', value: String(this.constructorWins(name, own)) },
      { label: 'Podiums this season', value: String(this.constructorPodiums(name, own)) },
      ...(real ? [{ label: 'Base', value: real.base }, { label: 'Engine', value: real.engine }, { label: 'In Formula 1 since', value: String(real.since) }] : []),
      ...(this.ownTeam?.name === name ? [{ label: 'Engine', value: this.engineSupplierOf(name) }, { label: 'In Formula 1 since', value: String(this.startSeason) }] : []),
    ];
    const plan: Fact[] = intel && strategy ? [
      { label: 'Philosophy', value: strategy.philosophy },
      { label: 'Car development', value: `${strategy.technicalPlan}. ${intel.developmentLabel}.` },
      { label: 'Board', value: `${intel.boardStyle}. Expects: ${intel.boardExpectation.toLowerCase()}.` },
      { label: 'Latest move', value: intel.lastDecision || 'Nothing announced yet.' },
    ] : [];

    const leader = own ? this.manager : this.principalOf(name);
    const principal = leader && {
      name: leader.name, about: `${styleName(leader.style)}${totalPoints(leader.stats) ? `, strongest in ${strongestText(leader.stats)}` : ''}`,
      stats: MANAGER_STATS.map(stat => ({ name: stat.name, value: leader.stats[stat.key] }))
    };
    const drivers: Person[] = own
      ? this.fantasyDriverAssets.map((asset, seat) => ({ name: asset.displayName || asset.name, role: seat === 0 ? 'Car 1' : 'Car 2', rating: asset.rating }))
      : team.drivers.map((driver, seat) => ({ name: driver.name, role: seat === 0 ? 'Car 1' : 'Car 2', rating: driver.rating }));
    const staff: Person[] = own
      ? this.staffRoleCards.flatMap(role => { const person = this.staffRoster[role.key]; return person ? [{ name: person.name, role: role.title, rating: person.rating, staffId: person.id }] : []; })
      : this.rivalStaffTargets.filter(target => target.team === name).map(target => ({ name: target.name, role: this.staffRoleLabel(target.role), rating: target.rating, staffId: target.id }));

    const sponsors = own ? this.sponsorContracts.map(deal => `${deal.name} (${deal.tier === 'title' ? 'title partner' : 'partner'})`) : [];
    const moneyFacts: Fact[] = own
      ? [{ label: 'Money in the bank', value: money(this.careerBudget) }, { label: 'Sponsors', value: String(this.sponsorContracts.length) }, { label: 'Reputation', value: `${Math.round(this.teamReputation)} of 100` }]
      : [
        ...(card ? [{ label: 'Development budget', value: money(card.budget) }] : []),
        ...(strategy ? [{ label: 'How they spend', value: strategy.financialApproach }, { label: 'Sponsors', value: strategy.sponsorPortfolio }, ...(strategy.sponsorValue > 0 ? [{ label: 'Sponsor income', value: `About ${money(strategy.sponsorValue)} a year` }] : []), { label: 'Commercial reputation', value: `${Math.round(strategy.commercialReputation)} of 100` }] : []),
      ];

    const seasons = this.teamPlayedSeasons(name, own);
    const playedTitles = seasons.filter(season => !season.running && season.position === 1).length;
    // A drivers' title in this career counts for the team the champion drove for that season.
    const driverTitles = this.careerSeasonHistory.filter(season => {
      const champion = (season.driverStandings ?? []).slice().sort((a, b) => b.points - a.points)[0];
      return !!champion && (own ? champion.team === this.teamName || champion.team === this.selectedCareerConstructorName : champion.team === name);
    }).length;
    const totals = { constructorsTitles: (real?.constructorsTitles ?? 0) + playedTitles, driversTitles: (real?.driversTitles ?? 0) + driverTitles, wins: (real?.wins ?? 0) + seasons.reduce((sum, season) => sum + season.wins, 0) };

    const you: string[] = [];
    if (own) you.push(this.completedRaces.length ? `You run this team. Right now: ${standing}.` : 'You run this team.');
    else {
      if (this.seasonRivalTeam === name) you.push('Your rival this season: the team the board wants you to beat.');
      const offer = this.managerJobOffers.find(item => item.team === name);
      if (offer) you.push(`They offered you the team principal job: ${offer.years} years at ${money(offer.annualSalary)} a year, with the target to ${this.managerObjectiveLabel(offer.objective).toLowerCase()}.`);
      const mine = this.championshipStandings.findIndex(item => !!item.fantasy);
      if (this.completedRaces.length && mine >= 0 && row) {
        const gap = this.championshipStandings[mine].points - row.points;
        you.push(gap === 0 ? 'Level on points with you this season.' : `${Math.abs(gap)} point${Math.abs(gap) === 1 ? '' : 's'} ${gap > 0 ? 'behind' : 'ahead of'} you this season.`);
      }
      if (speed) you.push(speed.toYou === 0 ? 'Their car is as fast as yours.' : `Their car is ${Math.abs(speed.toYou).toFixed(2)} s a lap ${speed.toYou < 0 ? 'faster' : 'slower'} than yours.`);
      if (intel) you.push(`If you ever join them: ${intel.opportunity} ${intel.risk}`);
    }

    return { name, color: team.color, own, gap: !speed || speed.place === 1 ? 'Fastest' : signedSeconds(speed.toBest), reliability: team.reliability, standing, position: this.completedRaces.length && row ? index + 1 : null, points: row?.points ?? 0, overview, plan, principal, drivers, staff, money: moneyFacts, sponsors, real, totals, seasons: seasons.slice().reverse(), you };
  }
}
