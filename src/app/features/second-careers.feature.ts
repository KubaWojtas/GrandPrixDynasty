import * as second from '../domain/second-careers';
import type { DriverCareerProfile } from '../app.models';
import type { AppComponent } from '../app.component';

/**
 * Drivers who stopped racing: the ones who come back.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class SecondCareersFeature {
  /** A comeback needs no job in the way, some speed left, and happens once in a career. */
  mayReturnToRacing(this: AppComponent, profile: DriverCareerProfile): boolean {
    return profile.retired && !profile.returnedYear && !!profile.retiredYear && !this.activeFormerDriverJob(profile)
      && this.ratingAfterYearsAway(profile) >= second.COMEBACK_MIN_RATING;
  }
  ratingAfterYearsAway(this: AppComponent, profile: DriverCareerProfile): number {
    const years = this.seasonYear - (profile.retiredYear ?? this.seasonYear);
    return second.comebackRating(profile.retiredRating ?? 0, profile.age - years, years);
  }
  /** The job a former driver has now, as text, or ''. */
  activeFormerDriverJob(this: AppComponent, profile: DriverCareerProfile): string {
    const role = profile.legacyRole ?? '';
    if (!['driverCoach', 'academyDirector', 'sportingDirector', 'teamPrincipal'].includes(role)) return '';
    return `${this.alumniStaffRoleLabel(role)} at ${profile.staffCareerRivalOffer?.status === 'accepted' ? profile.staffCareerRivalOffer.team : profile.legacyTeam}`;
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
}
