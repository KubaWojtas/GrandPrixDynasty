import * as second from '../domain/second-careers';
import { driverHistory } from '../domain/driver-history';
import { STAFF_KEYS, staffSalary } from '../domain/staff-roles';
import type { StaffPerson } from '../domain/staff-profile';
import type { DriverCareerProfile } from '../app.models';
import type { AppComponent } from '../app.component';

const staffId = (name: string) => `former-driver-${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-')}`;

/**
 * Drivers who stopped racing: the ones who come back, and the ones who work in the paddock.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class SecondCareersFeature {
  /** A comeback needs no job in the way, some speed left, and happens once in a career. */
  mayReturnToRacing(this: AppComponent, profile: DriverCareerProfile): boolean {
    return profile.retired && !profile.returnedYear && !!profile.retiredYear && !this.activeFormerDriverJob(profile) && !this.staffOffers.some(offer => offer.id === staffId(profile.name))
      && this.ratingAfterYearsAway(profile) >= second.COMEBACK_MIN_RATING;
  }
  ratingAfterYearsAway(this: AppComponent, profile: DriverCareerProfile): number {
    const years = this.seasonYear - (profile.retiredYear ?? this.seasonYear);
    return second.comebackRating(profile.retiredRating ?? 0, profile.age - years, years);
  }
  /** The job a former driver has now, as text, or ''. */
  activeFormerDriverJob(this: AppComponent, profile: DriverCareerProfile): string {
    const mine = STAFF_KEYS.find(key => this.staffRoster[key]?.id === staffId(profile.name));
    if (mine) return `${this.staffRoleLabel(mine)} at ${this.teamName}`;
    const leads = this.constructors.find(team => !this.isOwnTeam(team.name) && this.principalOf(team.name).name === profile.name);
    if (leads) return `Team principal at ${leads.name}`;
    if (profile.paddockTeam && profile.paddockRole) return `${this.staffRoleLabel(profile.paddockRole)} at ${profile.paddockTeam}`;
    const role = profile.legacyRole ?? '';
    if (!['driverCoach', 'academyDirector', 'sportingDirector', 'teamPrincipal'].includes(role)) return '';
    return `${this.alumniStaffRoleLabel(role)} at ${profile.staffCareerRivalOffer?.status === 'accepted' ? profile.staffCareerRivalOffer.team : profile.legacyTeam}`;
  }
  /** On the staff list of a team, or its principal: then the other jobs for former drivers are closed. */
  worksElsewhere(this: AppComponent, profile: DriverCareerProfile): boolean {
    return !!this.activeFormerDriverJob({ ...profile, legacyRole: undefined });
  }
  /** One line about life after racing, or '' when there is nothing to tell. */
  secondCareerLine(this: AppComponent, profile: DriverCareerProfile): string {
    const job = this.activeFormerDriverJob(profile);
    if (job) return `${job}.`;
    return profile.exit === 'break' ? `On a break since ${profile.retiredYear}. He may race again.` : '';
  }

  /** Every winter: people who stopped before this season get a year older, and some want to race again. */
  processDriverComebacks(this: AppComponent): void {
    for (const profile of Object.values(this.driverCareerProfiles)) {
      if (!profile.retired || !profile.retiredYear || profile.retiredYear >= this.seasonYear) continue;
      profile.age += 1;
      const roll = (this.hash(`${this.careerSaveId}|${profile.name}|${this.seasonYear}|comeback`) % 10000) / 10000;
      if (roll < second.comebackChance({ exit: profile.exit, age: profile.age, yearsAway: this.seasonYear - profile.retiredYear }) && this.mayReturnToRacing(profile)) this.returnToRacing(profile.name);
    }
  }
  returnToRacing(this: AppComponent, name: string): void {
    const profile = this.driverCareerProfiles[name], years = this.seasonYear - (profile.retiredYear ?? this.seasonYear), before = profile.retiredRating ?? 70, rating = this.ratingAfterYearsAway(profile);
    this.careerDriverMarket.push({ id: `market-return-${this.seasonYear}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, rating: before, potential: Math.max(before, profile.potential), currentTeam: 'Free Agent', annualSalary: 0, signingBonus: 0, racesRemaining: 0 });
    Object.assign(profile, { retired: false, returnedYear: this.seasonYear, careerForm: 0, developmentPlateau: 0 });
    for (const key of ['retirementReason', 'exit', 'legacyRole'] as const) delete profile[key];
    this.shiftDriverRating(name, rating - before, 'Years without racing');
    const entry = this.careerDriverMarket.find(driver => driver.name === name)!;
    entry.annualSalary = this.marketSalary(entry.rating);
    entry.signingBonus = Math.round(entry.annualSalary * 0.12);
    const relation = this.driverRelation(name);
    relation.motivation = Math.max(75, relation.motivation);
    relation.retirementConcern = Math.min(10, relation.retirementConcern);
    const away = `${years} year${years === 1 ? '' : 's'}`;
    this.recordDriverCareerMilestone(name, 'Free Agent', entry.rating, 'achievement', `Came back to racing after ${away} away.`, 'Comeback');
    this.driverMarketNews = [`${name} wants to race again after ${away} away.`, ...this.driverMarketNews].slice(0, 10);
    this.addCareerMail('paddock', 'Paddock desk', `${name} wants to race again`, `${name} is ${profile.age} and has been away for ${away}. He looks for a seat and is on the driver market. The time away has cost him some speed.`);
  }

  /** Every winter: a former driver nobody hired goes to a rival, and another one may look for a job. */
  processFormerDriverJobs(this: AppComponent): void {
    for (const offer of this.staffOffers.filter(item => item.id.startsWith('former-driver-'))) {
      const profile = this.driverCareerProfile(offer.name), rivals = this.constructors.filter(team => !this.isOwnTeam(team.name));
      const team = rivals[this.hash(`${this.careerSaveId}|${offer.name}|${this.seasonYear}|paddock-team`) % rivals.length].name;
      Object.assign(profile, { paddockTeam: team, paddockRole: offer.role });
      this.paddockStaffMovements = [{ id: offer.id, year: this.seasonYear, role: offer.role, name: offer.name, fromTeam: profile.retiredTeam || 'racing', toTeam: team, rating: offer.rating }, ...this.paddockStaffMovements].slice(0, 40);
      const message = `${team} appoint former driver ${offer.name} as ${this.staffRoleLabel(offer.role).toLowerCase()}.`;
      this.staffNews = [message, ...this.staffNews].slice(0, 10);
      this.careerCalendarNews.unshift({ date: this.careerCalendarDateIso, title: `Paddock staff appointment · ${team}`, detail: message, kind: 'news' });
    }
    this.staffOffers = this.staffOffers.filter(item => !item.id.startsWith('former-driver-'));
    this.refreshStaffOffers();
    const next = Object.values(this.driverCareerProfiles).filter(profile => profile.retired && profile.retiredYear && !this.activeFormerDriverJob(profile)
      && !this.staffCareerRecords.some(record => record.id === staffId(profile.name))
      && second.wantsPaddockJob({ exit: profile.exit, yearsAway: this.seasonYear - profile.retiredYear, seasons: profile.seasons, age: profile.age, roll: (this.hash(`${this.careerSaveId}|${profile.name}|${this.seasonYear}|paddock-job`) % 1000) / 1000 }))
      .sort((a, b) => b.seasons - a.seasons)[0];
    if (next) this.offerPaddockJob(next.name);
  }
  offerPaddockJob(this: AppComponent, name: string): void {
    const profile = this.driverCareerProfile(name), seed = this.hash(`${this.careerSaveId}|${name}|paddock-work`);
    const role = second.PADDOCK_JOBS[seed % second.PADDOCK_JOBS.length], rating = second.paddockRating(profile.seasons, seed >>> 5);
    this.staffOffers.push({ id: staffId(name), name, role, rating, annualSalary: staffSalary(role, rating) });
    this.addCareerMail('paddock', 'Paddock desk', `${name} wants to work in the paddock`, `Former driver ${name} is looking for a job as ${this.staffRoleLabel(role).toLowerCase()}. You find the offer with the other people you can hire. Next winter a rival team will take the chance if you do not.`);
  }
  /** Former drivers with enough seasons behind them to lead a team, and without a job. */
  formerDriversForPrincipal(this: AppComponent): string[] {
    return Object.values(this.driverCareerProfiles).filter(profile => profile.retired && profile.exit !== 'break' && profile.retiredYear && this.seasonYear - profile.retiredYear >= 3
      && profile.seasons >= 8 && profile.age <= 62 && !this.activeFormerDriverJob(profile) && !this.staffOffers.some(offer => offer.id === staffId(profile.name))).map(profile => profile.name);
  }
  /** Staff pages: the racing past of somebody who used to drive, from the seasons the game knows. */
  racingPast(this: AppComponent, id: string): StaffPerson['racer'] {
    const profile = id.startsWith('former-driver-') ? Object.values(this.driverCareerProfiles).find(item => staffId(item.name) === id) : undefined;
    if (!profile) return undefined;
    const until = profile.retiredYear ?? this.seasonYear, stints: { from: number; to: number; team: string }[] = [];
    for (const season of driverHistory(profile.name, this.careerSeasonHistory, this.seasonYear)) {
      const last = stints[stints.length - 1];
      if (season.year > until) continue;
      if (last?.team === season.team && last.to === season.year - 1) last.to = season.year;
      else stints.push({ from: season.year, to: season.year, team: season.team });
    }
    if (profile.retiredTeam && stints[stints.length - 1]?.team !== profile.retiredTeam) stints.push({ from: until, to: until, team: profile.retiredTeam });
    return { age: profile.age, seasons: profile.seasons + this.seasonYear - until, until, stints };
  }
}
