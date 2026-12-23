import type { AppComponent } from '../app.component';
import { leadingTrait } from '../domain/driver-character';
import { driverHistory } from '../domain/driver-history';
import * as relations from '../domain/driver-relationships';

export type DriverBondView = { name: string; title: string; level: relations.BondLevel; known: boolean; reason: string; talks: string };
export type DriverRelationshipsView = {
  own: boolean;
  team: DriverBondView[];
  engineer: { name: string; fit: relations.StaffFit; title: string; reason: string; certain: boolean } | null;
  others: DriverBondView[];
};

/**
 * Who a driver gets on with, for the driver profile and for contract talks. Only reads: looking at a profile never
 * creates or changes a relationship.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class DriverRelationshipsFeature {
  /** What really happened between two drivers, or null when they have no history. */
  driverBond(this: AppComponent, a: string, b: string): relations.Bond | null {
    const mates = this.teammateRelationships[this.teammateRelationshipKey(a, b)], paddock = this.paddockDriverRelationships[this.paddockRelationshipKey(a, b)];
    return relations.strongestBond([...(mates ? [relations.teammateBond(mates)] : []), ...(paddock ? [relations.paddockBond(paddock)] : [])]);
  }

  /** The seat a driver has in your team, or -1. */
  ownSeatOf(this: AppComponent, name: string): number { return this.fantasyDriverAssets.findIndex(asset => (asset.displayName || asset.name) === name); }

  /** The teammate a driver would have in a seat of your team, or an empty text. */
  teammateInSeat(this: AppComponent, name: string, seat: number): string {
    const mate = this.fantasyDriverAssets[seat === 0 ? 1 : 0], mateName = mate ? mate.displayName || mate.name : '';
    return mateName === name ? '' : mateName;
  }

  /** Salary share added or taken off because of the teammate in the seat under discussion. */
  teammateSalaryShift(this: AppComponent, name: string, seat: number): number {
    const mate = this.teammateInSeat(name, seat);
    return mate ? relations.teammateSalaryShift(this.driverBond(name, mate)) : 0;
  }

  /** What the bond with the teammate does to these talks, for the talks screens. */
  talksTeammateNote(this: AppComponent, name: string, seat: number): string {
    const mate = this.teammateInSeat(name, seat), bond = mate ? this.driverBond(name, mate) : null;
    const effect = relations.bondInTalks(bond, mate, this.fantasyDriverAssets.some(asset => (asset.displayName || asset.name) === name));
    return bond && effect ? `${relations.bondTitle(bond, mate)}. ${effect}` : '';
  }

  bondLabel(this: AppComponent, bond: DriverBondView): string {
    const label = { close: 'Friend', good: 'Good', neutral: 'Neutral', tense: 'Tense', hostile: 'Feud' }[bond.level];
    return bond.known || bond.level === 'neutral' ? label : `Expected: ${label.toLowerCase()}`;
  }

  driverRelationshipsView(this: AppComponent, name: string): DriverRelationshipsView {
    const ownNames = this.fantasyDriverAssets.map(asset => asset.displayName || asset.name), own = ownNames.includes(name);
    const view = (other: string, bond: relations.Bond, talks = ''): DriverBondView => ({ name: other, title: relations.bondTitle(bond, other), level: bond.level, known: bond.known, reason: bond.reason, talks });
    const shared = (other: string) => this.sharedTeamSeasons(name, other);
    const team = ownNames.filter(other => other !== name).map(other => {
      const known = this.driverBond(name, other), bond = known ?? relations.expectedBond(this.driverPersonality(name), this.driverPersonality(other)), past = own ? '' : shared(other);
      return view(other, { ...bond, reason: past ? known ? `${bond.reason} ${past}` : past : bond.reason }, relations.bondInTalks(known, other, own));
    });

    const partners = new Set([...Object.values(this.teammateRelationships), ...Object.values(this.paddockDriverRelationships)]
      .filter(pair => pair.driverA === name || pair.driverB === name).map(pair => pair.driverA === name ? pair.driverB : pair.driverA));
    const mates = this.constructors.find(item => item.drivers.some(driver => driver.name === name))?.drivers.map(driver => driver.name) ?? [];
    const others: DriverBondView[] = [];
    for (const other of new Set([...partners, ...this.constructors.flatMap(item => item.drivers.map(driver => driver.name))])) {
      if (other === name || ownNames.includes(other) || this.driverCareerProfiles[other]?.retired) continue;
      const bond = this.driverBond(name, other), past = shared(other);
      const expected = !bond && mates.includes(other) ? relations.expectedBond(this.driverPersonality(name), this.driverPersonality(other)) : null;
      // Only a real story is shown: a neutral pair is a close finish or a single touch, unless they were teammates.
      if ((!bond || bond.level === 'neutral') && !past && !expected && !mates.includes(other)) continue;
      others.push(view(other, expected ? { ...expected, reason: past || expected.reason } : bond ? { ...bond, reason: past ? `${bond.reason} ${past}` : bond.reason } : { level: 'neutral', known: true, reason: past }));
    }
    others.sort((a, b) => relations.bondStrength(b.level) - relations.bondStrength(a.level) || a.name.localeCompare(b.name));
    return { own, team, engineer: this.driverEngineerFit(name, own), others };
  }

  /** "Both drove for McLaren in 2019 and 2020." Only full seasons are known, so it never claims more than that. */
  sharedTeamSeasons(this: AppComponent, a: string, b: string): string {
    const seasons = driverHistory(b, this.careerSeasonHistory, this.seasonYear);
    const same = driverHistory(a, this.careerSeasonHistory, this.seasonYear).filter(row => seasons.some(item => item.year === row.year && item.team === row.team));
    if (!same.length) return '';
    const last = same[same.length - 1], years = same.filter(row => row.team === last.team).map(row => row.year);
    return `Both drove for ${last.team} in ${years.length < 2 ? years[0] : `${years.slice(0, -1).join(', ')} and ${years[years.length - 1]}`}.`;
  }

  driverEngineerFit(this: AppComponent, name: string, own: boolean): DriverRelationshipsView['engineer'] {
    const engineer = this.staffRoster.raceEngineer;
    if (!engineer) return null;
    const trait = this.driverCareerProfiles[name]?.hiddenTrait || leadingTrait(this.driverHiddenScores(name));
    const actual = relations.staffFit(this.personalityCompatibility(trait, this.hiddenStaffProfile(engineer.id).trait));
    const market = this.careerDriverMarket.find(driver => driver.name === name);
    const certain = own || this.academyRoster.some(driver => driver.name === name) || (!!market && this.driverScoutReports[market.id]?.level === 'full');
    const fit = certain ? actual : relations.estimatedFit(actual, this.hash(`${this.careerSaveId}|${name}|${engineer.id}|fit-estimate`));
    const record = this.driverStaffChemistry[this.chemistryKey(name, engineer.id)];
    return {
      name: engineer.name, fit, certain,
      title: { good: 'Good fit', neutral: 'Neutral fit', difficult: 'Difficult fit' }[fit],
      reason: record?.events ? `${this.driverStaffChemistryLabel(record)} after ${record.events} race${record.events === 1 ? '' : 's'} together.`
        : { good: 'Their characters work well together.', neutral: 'Nothing in their characters helps or hurts.', difficult: 'Their characters work against each other.' }[fit],
    };
  }
}
