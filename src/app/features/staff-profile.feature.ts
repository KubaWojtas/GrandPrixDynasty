import type { AppComponent } from '../app.component';
import type { CommercialSpecialistRole, StaffRole } from '../app.models';
import { pastJobs, staffAge, staffBiography, type StaffJob, type StaffPerson } from '../domain/staff-profile';

type Term = { label: string; value: string };

/** "Race Engineer" becomes "Race engineer", like the other job titles. */
const sentenceCase = (title: string) => title.charAt(0).toUpperCase() + title.slice(1).toLowerCase();
type StaffPlace = { label: string; tab: 'staff' | 'hire' | 'commercial' | 'scouts' };

export type StaffProfileView = {
  id: string; name: string; roleTitle: string; team: string; rating: number; age: number;
  /** One line under the name, e.g. "Your race engineer" or "Free to hire". */
  status: string;
  biography: string[];
  contract: Term[];
  /** The numbers at the top, and the contract without them. */
  tiles: { label: string; value: string; note: string }[]; terms: Term[]; experience: number;
  /** Jobs, newest first; `to: null` is the job the person has now. */
  jobs: StaffJob[];
  /** What happened while working for you, newest first. */
  withYou: string[];
  /** Where the player can act on this person. */
  place: StaffPlace | null;
};

/** One person found in the game, with what the profile shows about their contract. */
type Found = { person: StaffPerson; status: string; contract: Term[]; specialism: string; withYou: string[]; place: StaffPlace | null; formerJob?: StaffJob };

/**
 * A profile for anyone working in the paddock who is not a driver: your staff, people you can hire, staff at rival
 * teams and staff who used to work for you. Opened by clicking a name.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class StaffProfileFeature {
  openStaffProfile(this: AppComponent, id: string): void { if (!id) return; this.teamProfileName = ''; this.driverProfileName = ''; this.staffProfileId = id; this.commandPaletteOpen = false; }
  closeStaffProfile(this: AppComponent): void { this.staffProfileId = ''; }

  /** Experience for people the game gives none: better people have usually worked longer. */
  staffExperienceGuess(this: AppComponent, id: string, rating: number): number {
    return Math.max(2, Math.min(22, Math.round((rating - 55) / 2.2) + this.hash(`${id}|experience`) % 4));
  }

  /** The year someone already at your team when the career began first joined it. */
  staffStartingYear(this: AppComponent, id: string): number {
    return this.startSeason - 1 - this.hash(`${id}|joined`) % 5;
  }

  findStaffPerson(this: AppComponent, id: string): Found | null {
    const year = this.seasonYear;
    const money = (value: number) => `${this.shortMoney(value)} a year`;
    const until = (seasonsLeft: number) => seasonsLeft <= 1 ? `End of ${year}` : `End of ${year + seasonsLeft - 1} (${seasonsLeft} seasons)`;
    const person = (data: Omit<StaffPerson, 'kind'> & { kind?: StaffPerson['kind'] }): StaffPerson => ({ kind: 'technical', ...data });
    const technical = (role: StaffRole) => this.staffRoleLabel(role);
    const commercialTitle = (role: CommercialSpecialistRole) => this.commercialSpecialistRoles.find(item => item.key === role)?.title ?? 'Commercial specialist';

    for (const role of Object.keys(this.staffRoster) as StaffRole[]) {
      const staff = this.staffRoster[role];
      if (staff?.id !== id) continue;
      const contract = this.staffLongTermContracts[role], trust = this.staffRelationships[role]?.trust;
      const since = staff.id.startsWith('staff-start-') ? this.staffStartingYear(staff.id) : year - (contract?.yearsAtTeam ?? 0);
      const terms: Term[] = [
        { label: 'Salary', value: money(staff.annualSalary) },
        { label: 'Contract', value: staff.racesRemaining > 0 ? `${until(Math.ceil(staff.racesRemaining / Math.max(1, this.seasonRaceCount)))}, ${staff.racesRemaining} races left` : 'Ended, rolling on' },
        { label: 'Renewals', value: String(staff.renewals) },
      ];
      if (contract) terms.push({ label: 'Loyalty', value: `${Math.round(contract.loyalty)} of 100` });
      if (trust !== undefined) terms.push({ label: 'Trust in you', value: `${Math.round(trust)} of 100` });
      return { person: person({ id, name: staff.name, roleKey: role, roleTitle: technical(role), rating: staff.rating, experienceYears: staff.experienceYears ?? this.staffExperienceGuess(id, staff.rating), team: this.teamName, since }),
        status: `Your ${technical(role).toLowerCase()}`, contract: terms, specialism: this.staffSpecialism(role), withYou: [...(contract?.history ?? [])].reverse(), place: { label: 'Manage on the staff page', tab: 'staff' } };
    }
    const offer = this.staffOffers.find(item => item.id === id);
    if (offer) {
      return { person: person({ id, name: offer.name, roleKey: offer.role, roleTitle: technical(offer.role), rating: offer.rating, experienceYears: this.staffExperienceGuess(id, offer.rating), team: '', since: year }),
        status: 'Free to hire', contract: [{ label: 'Status', value: 'No team, free to hire' }, { label: 'Asks for', value: money(offer.annualSalary) }],
        specialism: this.staffScoutingReports[id]?.specialism ?? '', withYou: [], place: { label: 'See on the hiring page', tab: 'hire' } };
    }
    const rival = this.rivalStaffTargets.find(item => item.id === id);
    if (rival) {
      const since = year - Math.min(rival.experienceYears, 1 + this.hash(`${id}|since`) % 4);
      return { person: person({ id, name: rival.name, roleKey: rival.role, roleTitle: technical(rival.role), rating: rival.rating, experienceYears: rival.experienceYears, team: rival.team, since }),
        status: `${technical(rival.role)} at ${rival.team}`,
        contract: [{ label: 'Team', value: rival.team }, { label: 'Contract', value: until(rival.contractYears) }, { label: 'Free to talk from', value: String(rival.availableYear) }, { label: 'Earns about', value: money(rival.annualSalary) }],
        specialism: this.staffScoutingReports[id]?.specialism ?? '', withYou: [], place: { label: 'See on the hiring page', tab: 'hire' } };
    }
    const move = this.paddockStaffMovements.find(item => item.id === id);
    if (move) {
      return { person: person({ id, name: move.name, roleKey: move.role, roleTitle: technical(move.role), rating: move.rating, experienceYears: this.staffExperienceGuess(id, move.rating), team: move.toTeam, since: move.year }),
        status: `${technical(move.role)} at ${move.toTeam}`, contract: [{ label: 'Team', value: move.toTeam }, { label: 'Joined', value: `${move.year}, from ${move.fromTeam}` }], specialism: '', withYou: [], place: null };
    }
    const protege = this.staffProteges.find(item => item.id === id);
    if (protege) {
      return { person: person({ id, name: protege.name, roleKey: protege.role, roleTitle: `Junior ${technical(protege.role).toLowerCase()}`, rating: protege.rating, experienceYears: protege.experienceYears, team: this.teamName, since: year - Math.min(protege.experienceYears, 2) }),
        status: `Learning from ${protege.mentorName}`, contract: [{ label: 'Role', value: `Future ${technical(protege.role).toLowerCase()}` }, { label: 'Mentor', value: protege.mentorName }],
        specialism: '', withYou: [], place: { label: 'Manage on the staff page', tab: 'staff' } };
    }
    for (const role of Object.keys(this.commercialSpecialists) as CommercialSpecialistRole[]) {
      const specialist = this.commercialSpecialists[role];
      if (specialist?.id !== id) continue;
      return { person: person({ id, name: specialist.name, roleKey: role, roleTitle: commercialTitle(role), kind: 'commercial', rating: specialist.rating, experienceYears: specialist.experienceYears, team: this.teamName, since: specialist.hiredYear }),
        status: `Your ${commercialTitle(role).toLowerCase()}`, contract: [{ label: 'Salary', value: money(specialist.annualSalary) }, { label: 'Contract', value: until(this.commercialStaffReview(role).contractYearsRemaining) }, { label: 'Hired', value: String(specialist.hiredYear) }],
        specialism: '', withYou: [], place: { label: 'Manage commercial staff', tab: 'commercial' } };
    }
    const commercialOffer = this.commercialSpecialistOffers.find(item => item.id === id);
    if (commercialOffer) {
      return { person: person({ id, name: commercialOffer.name, roleKey: commercialOffer.role, roleTitle: commercialTitle(commercialOffer.role), kind: 'commercial', rating: commercialOffer.rating, experienceYears: commercialOffer.experienceYears, team: '', since: year }),
        status: 'Free to hire', contract: [{ label: 'Status', value: 'No team, free to hire' }, { label: 'Asks for', value: money(commercialOffer.annualSalary) }], specialism: '', withYou: [], place: { label: 'See commercial staff', tab: 'commercial' } };
    }
    const leader = this.commercialSuccessionCandidates.find(item => item.id === id);
    if (leader) {
      return { person: person({ id, name: leader.name, roleKey: 'partnershipsManager', roleTitle: 'Commercial director', kind: 'commercial', rating: leader.rating, experienceYears: leader.experienceYears, team: '', since: year }),
        status: 'Could lead your commercial team', contract: [{ label: 'Status', value: 'From outside the team' }, { label: 'Asks for', value: money(leader.annualSalary) }], specialism: leader.specialism, withYou: [], place: { label: 'See commercial staff', tab: 'commercial' } };
    }
    const scout = this.careerScouts.find(item => item.id === id);
    if (scout) {
      return { person: person({ id, name: scout.name, roleKey: 'scout', roleTitle: 'Driver scout', kind: 'scout', rating: scout.rating, experienceYears: scout.experience, team: this.teamName, since: scout.hiredYear }),
        status: `Your scout · ${this.scoutFocusLabel(scout.focus)}`, contract: [{ label: 'Salary', value: money(scout.annualSalary) }, { label: 'Hired', value: String(scout.hiredYear) }, { label: 'Reports written', value: String(scout.reportsCompleted) }],
        specialism: this.scoutFocusLabel(scout.focus), withYou: [], place: { label: 'Manage scouts', tab: 'scouts' } };
    }
    const scoutCandidate = this.scoutCandidates.find(item => item.id === id);
    if (scoutCandidate) {
      return { person: person({ id, name: scoutCandidate.name, roleKey: 'scout', roleTitle: 'Driver scout', kind: 'scout', rating: scoutCandidate.rating, experienceYears: this.staffExperienceGuess(id, scoutCandidate.rating), team: '', since: year }),
        status: 'Free to hire', contract: [{ label: 'Status', value: 'No team, free to hire' }, { label: 'Asks for', value: money(scoutCandidate.annualSalary) }, { label: 'Signing cost', value: this.shortMoney(scoutCandidate.signingCost) }],
        specialism: this.scoutFocusLabel(scoutCandidate.focus), withYou: [], place: { label: 'See scouts to hire', tab: 'scouts' } };
    }
    const record = this.staffCareerRecords.find(item => item.id === id);
    if (record) {
      const end = record.endYear ?? year;
      return { person: person({ id, name: record.name, roleKey: record.role, roleTitle: technical(record.role), rating: record.peakRating, experienceYears: this.staffExperienceGuess(id, record.peakRating) + (year - record.startYear), team: record.team, since: end }),
        status: `${technical(record.role)} at ${record.team}`, contract: [{ label: 'Team', value: record.team }, { label: 'Worked for you', value: `${record.startYear}–${end}` }, { label: 'Reputation', value: `${record.reputation} of 100` }],
        specialism: '', withYou: [...record.achievements].reverse(), place: null,
        formerJob: { from: record.startYear, to: end, team: this.teamName, title: sentenceCase(technical(record.role)) } };
    }
    return null;
  }

  staffProfileView(this: AppComponent): StaffProfileView | null {
    const found = this.staffProfileId ? this.findStaffPerson(this.staffProfileId) : null;
    if (!found) return null;
    const { formerJob } = found, racer = this.racingPast(found.person.id), person: StaffPerson = racer ? { ...found.person, racer, experienceYears: racer.seasons } : found.person, year = this.seasonYear;
    // A former employee's jobs before they joined you end where their time with you began.
    const before = formerJob ? pastJobs({ ...person, since: formerJob.from, experienceYears: Math.max(0, person.experienceYears - (year - formerJob.from)) }, formerJob.from) : pastJobs(person, year);
    const current: StaffJob[] = person.team ? [{ from: person.since, to: null, team: person.team, title: sentenceCase(person.roleTitle) }] : [];
    const tile = (label: string) => { const term = found.contract.find(item => item.label === label); return term ? [{ label, value: term.value.replace(/ of 100$/, ''), note: 'of 100' }] : []; };
    const marks = ['Trust in you', 'Loyalty', 'Reputation'].flatMap(tile);
    const years = person.experienceYears;
    return {
      tiles: [{ label: 'Rating', value: String(person.rating), note: 'of 100' }, ...(marks.length ? marks : [{ label: 'Experience', value: String(years), note: years === 1 ? 'year' : 'years' }])],
      terms: found.contract.filter(term => !marks.some(mark => mark.label === term.label)), experience: years,
      id: person.id, name: person.name, roleTitle: person.roleTitle, team: person.team || 'No team', rating: person.rating, age: staffAge(person),
      status: found.status, biography: staffBiography(person, before, year, found.specialism), contract: found.contract,
      jobs: [...before, ...(formerJob ? [formerJob] : []), ...current].reverse(), withYou: found.withYou, place: found.place,
    };
  }

  /** Takes the player to where they can act on the person in the profile. */
  goToStaffFromProfile(this: AppComponent, place: StaffPlace): void {
    this.closeStaffProfile();
    if (place.tab === 'scouts') { this.navigateDock('team', 'academy'); this.academyTab = 'scouts'; return; }
    this.navigateDock('team', 'staff');
    this.staffTab = place.tab;
  }
}
