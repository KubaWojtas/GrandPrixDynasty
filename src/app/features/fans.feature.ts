import type { FantasyAsset, Race } from '../app.models';
import type { AppComponent } from '../app.component';
import * as fans from '../domain/fans';
import * as finance from '../domain/finance';
import { racePlace } from '../domain/leagues';
import { surname } from '../domain/storylines';
import { stable } from './dock.feature';

export type FanShare = { name: string; share: number; own: boolean };
export type FanGoodbye = { name: string; before: number; after: number; money: number; sponsors: number };

/**
 * The fan base: what moves it, whom the fans come for and what happens when a driver leaves.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class FansFeature {
  /** Your race drivers. A stand-in for one race has no fans of his own here. */
  fanDrivers(this: AppComponent): FantasyAsset[] {
    const cover = this.raceDaySubstitution;
    return this.fantasyDriverAssets.map((asset, seat) => cover && cover.seat === seat ? cover.originalAsset : asset);
  }
  fanSplit(this: AppComponent): { drivers: Record<string, number>; team: number } {
    const races = this.completedRaces.filter(race => !race.beforeYou);
    return fans.fanShares(this.fanDrivers().map(asset => {
      const name = this.driverName(asset);
      return { name, rating: asset.rating, renewals: this.driverContracts[name]?.renewals ?? 0, left: this.fanState.drivers[name]?.left,
        places: races.flatMap(race => (race.fantasyResults ?? []).filter(car => car.name === name && car.status !== 'DNF' && car.position > 0).map(car => car.position)) };
    }), this.teamReputation);
  }

  /** What a gain is worth at today's score. */
  fanGain(this: AppComponent, gain: number): number { return fans.gainAt(this.commercialFanPopularity, gain); }
  /** Every gain goes through here. Returns what it was worth. */
  gainFans(this: AppComponent, gain: number, title: string, detail = ''): number {
    const worth = this.fanGain(gain);
    this.moveFans(worth, title, detail);
    return worth;
  }
  moveFans(this: AppComponent, change: number, title: string, detail = ''): void {
    const before = this.commercialFanPopularity;
    if (this.careerStarted && !this.leagueState) this.startFanSeason();
    this.commercialFanPopularity = Math.max(0, Math.min(100, before + change));
    const real = this.commercialFanPopularity - before;
    if (real) this.fanState = { ...this.fanState, moves: fans.withMove(this.fanState.moves, { title, detail, change: real }) };
  }
  /** A new list for a new season. A new team starts without a past: its drivers are simply there. */
  startFanSeason(this: AppComponent): void {
    const team = this.selectedCareerConstructorName;
    if (this.fanState.team !== team) {
      // The fans belong to the team, so they do not move with you to another one.
      if (this.fanState.team) this.commercialFanPopularity = fans.USUAL_FANS;
      const split = this.fanSplit();
      this.fanState = { ...fans.noFanState(), team, year: this.seasonYear, start: this.commercialFanPopularity,
        drivers: Object.fromEntries(this.fanDrivers().map(asset => { const name = this.driverName(asset); return [name, { share: split.drivers[name], end: this.driverContracts[name]?.contractEndYear }]; })) };
    } else if (this.fanState.year !== this.seasonYear) this.fanState = { ...this.fanState, year: this.seasonYear, start: this.commercialFanPopularity, moves: [] };
  }

  /** Your favourite: the driver of yours most fans come for. */
  fanFavourite(this: AppComponent): string {
    return Object.entries(this.fanSplit().drivers).sort(([, a], [, b]) => b - a)[0]?.[0] ?? '';
  }
  /**
   * Compares your drivers with what the fans last knew: who left, who came, who signed for longer.
   * It runs every day, after a race, after a release and around the start of a season, so no contract route can be missed.
   */
  checkFans(this: AppComponent): void {
    if (!this.careerStarted || this.leagueState || this.freeAgent) return;
    this.startFanSeason();
    const now = this.fanDrivers(), names = now.map(asset => this.driverName(asset)), known = this.fanState.drivers;
    // While nobody has left, the shares are those of today. After that, those from before he left count.
    const refresh = () => { const split = this.fanSplit(); for (const name of names) if (known[name]) known[name].share = split.drivers[name]; };
    if (Object.keys(known).every(name => names.includes(name))) refresh();
    const shared = Object.entries(known).sort(([, a], [, b]) => b.share - a.share)[0]?.[0];
    for (const [name, driver] of Object.entries(known)) if (!names.includes(name)) {
      if (!driver.left) this.fansLose(name, driver.share, driver.ownChoice || !!this.driverCareerProfiles[name]?.retired, name === shared);
      delete known[name];
    }
    for (const asset of now) {
      const name = this.driverName(asset), contract = this.driverContracts[name], driver = known[name];
      if (!driver) {
        known[name] = { share: 0, end: contract?.contractEndYear };
        this.gainFans(fans.arrivalGain(asset.rating), `${surname(name)} joins`, 'He brings fans of his own');
        continue;
      }
      if (!contract) continue;
      if (driver.end !== undefined && contract.contractEndYear !== undefined && contract.contractEndYear > driver.end && driver.extended !== this.seasonYear) {
        driver.extended = this.seasonYear;
        delete driver.left;
        this.gainFans(name === shared ? 3 : 1, `${surname(name)} stays until ${contract.contractEndYear}`, 'Fans like loyalty');
      }
      driver.end = contract.contractEndYear;
      const rival = this.leavesForRival(asset);
      driver.ownChoice = rival || (this.departureAccepted(asset) && this.leftAfterStory(name));
      if (!driver.left && (this.driverReleased(asset) || rival)) {
        driver.left = rival ? fans.OWN_CHOICE : 1;
        this.fansLose(name, driver.share, rival, name === shared);
      }
    }
    refresh();
  }
  fansLose(this: AppComponent, name: string, share: number, ownChoice: boolean, favourite: boolean): void {
    const loss = fans.departureLoss(this.commercialFanPopularity, share, ownChoice ? fans.OWN_CHOICE : 1);
    this.moveFans(-loss, `${surname(name)} leaves`, ownChoice ? 'It was not your decision' : 'You let him go');
    if (ownChoice || !favourite) return;
    this.sponsorContracts = this.sponsorContracts.map(deal => ({ ...deal, satisfaction: Math.max(0, this.sponsorSatisfaction(deal) - fans.SPONSOR_WORRY) }));
    this.addCareerMail('management', 'Fan club', `Not ${surname(name)}!`, `You let our favourite go. Many of us came to the races for ${name}, and not all of us will come back.${this.sponsorContracts.length ? ' Your sponsors have heard from us too.' : ''}`);
  }

  fansAfterRace(this: AppComponent, race: Race): void {
    if (!this.careerStarted) return;
    const best = (race.fantasyResults ?? []).filter(car => car.status !== 'DNF' && car.position > 0).sort((a, b) => a.position - b.position)[0];
    const gain = best ? fans.resultGain(best.position, this.teamExpectedFinish(this.selectedCareerConstructorName) - 0.5) : 0;
    if (gain) this.gainFans(gain, `${surname(best.name)} ${best.position === 1 ? 'wins' : 'on the podium'}`, racePlace(race.name.replace(/ Grand Prix$/, '')));
    const own = this.completedRaces.filter(item => !item.beforeYou), dry = own.length - 1 - own.map(item => item.fantasyPoints > 0).lastIndexOf(true);
    if (dry && dry % fans.DRY_RACES === 0) this.moveFans(-fans.DRY_LOSS, 'Three races without points', racePlace(race.name.replace(/ Grand Prix$/, '')));
    this.checkFans();
  }

  // ---- The page ------------------------------------------------------------------------------------------------

  fansHeadline(this: AppComponent): { title: string; sub: string } {
    return { title: `${this.commercialFanPopularity} out of 100`, sub: 'Your fan base grows with wins, loyalty and drivers people love.' };
  }
  fanShareRows(this: AppComponent): FanShare[] {
    const split = this.fanSplit();
    return stable(this, 'fan-shares', [...Object.entries(split.drivers).sort(([, a], [, b]) => b - a).map(([name, share]) => ({ name, share, own: true })), { name: 'The team', share: split.team, own: false }]);
  }
  /** The list of this season, and the score it began with. */
  fanSeason(this: AppComponent): { start: number; moves: fans.FanMove[] } {
    const current = this.fanState.year === this.seasonYear && this.fanState.team === this.selectedCareerConstructorName;
    return stable(this, 'fan-season', { start: current ? this.fanState.start : this.commercialFanPopularity, moves: current ? this.fanState.moves : [] });
  }
  /** What letting your favourite go would do today. Null when he leaves already and you have no say in it. */
  fanGoodbye(this: AppComponent): FanGoodbye | null {
    const name = this.fanFavourite(), before = this.commercialFanPopularity;
    const known = this.fanState.drivers[name];
    if (!name || known?.left || known?.ownChoice) return null;
    const after = before - fans.departureLoss(before, this.fanSplit().drivers[name]);
    return stable(this, 'fan-goodbye', { name, before, after, money: this.merchandiseWith(before) - this.merchandiseWith(after), sponsors: this.sponsorContracts.length });
  }
  /** Merchandise money for a race with this many fans. */
  merchandiseWith(this: AppComponent, score: number): number {
    return finance.merchandiseRevenue({ fanPopularity: score, sponsorBrandImage: this.careerSponsorBrandImage, merchandiseLevel: this.commercialMerchandiseLevel, appeal: Math.max(0, Math.min(100, this.commercialAppeal - Math.round((this.commercialFanPopularity - score) * 0.35))), teamReputation: this.teamReputation });
  }
  planFanCampaign(this: AppComponent): void { this.navigateDock('business', 'sponsors'); this.sponsorTab = 'business'; }
}
