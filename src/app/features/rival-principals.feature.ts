import type { AppComponent } from '../app.component';
import type { AcademyDriver, Race } from '../app.models';
import { addDays } from '../domain/agent-talks';
import { unusedDriverName } from '../domain/driver-names';
import { racePlace } from '../domain/leagues';
import * as rules from '../domain/rival-principals';
import { stable } from './dock.feature';

export type PrincipalRow = { team: string; color: string; name: string; score: number; attitude: rules.Attitude; deal: string };
export type PrincipalMemories = { team: string; name: string; rows: { text: string; when: string; feeling: string; tone: string }[] };

const SIGNED: Record<rules.SignedKind, (name: string) => string> = { staff: name => `You signed ${name}`, driver: name => `You signed ${name}`, junior: name => `You took ${name} from the academy` };
const RESERVE_NAMES = ['Jonas Lindqvist', 'Marco Bellini', 'Oskar Nowak', 'Daniel Ferreira', 'Felix Brandt', 'Louis Marchand'];

/**
 * The other team principals: they call you, remember how you treated them and keep to deals.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RivalPrincipalsFeature {
  /** Only in F1, and only teams other than yours. */
  rivalPrincipalTeams(this: AppComponent): string[] {
    return this.careerStarted && !this.lowerLeague && !this.freeAgent ? this.constructors.map(team => team.name).filter(name => name !== this.selectedCareerConstructorName) : [];
  }
  /** Teams without a known principal keep their opinion under the name of the team. */
  principalName(this: AppComponent, team: string): string { const { name } = this.principalOf(team); return name === 'Team principal' ? `The ${team} team principal` : name; }
  principalScore(this: AppComponent, team: string): number { return rules.scoreOf(this.rivalPrincipals, this.principalName(team)); }

  principalRemembers(this: AppComponent, team: string, text: string, change: number): void {
    if (this.rivalPrincipalTeams().includes(team)) this.rivalPrincipals = rules.remember(this.rivalPrincipals, this.principalName(team), { text, iso: this.careerCalendarDateIso, change });
  }

  // ---- What you do to them ---------------------------------------------------------------------------------

  /** The deal that stands in the way. Deals end when the season does. */
  dealAgainst(this: AppComponent, team: string, kind: rules.SignedKind): rules.Deal | undefined {
    return this.seasonComplete ? undefined : rules.dealAgainst(this.rivalPrincipals, team, this.seasonYear, kind);
  }
  /** Asks before you break your word. True when nothing stands in the way or you go on anyway. */
  mayBreakDeal(this: AppComponent, team: string, kind: rules.SignedKind): boolean {
    const deal = this.dealAgainst(team, kind);
    if (!deal || window.confirm(`You have a deal with ${team}: ${rules.dealText(deal.kind).toLowerCase()}, until the end of the season.\n\nIf you go on, you break it. ${deal.principal} will be angry${deal.driverId ? ', and the reserve driver goes back at once' : ''}.`)) return true;
    this.toast = `You kept your deal with ${team}.`;
    return false;
  }
  breakDeal(this: AppComponent, team: string, kind: rules.SignedKind): void {
    const deal = this.dealAgainst(team, kind);
    if (!deal) return;
    this.endDeal(deal);
    this.principalRemembers(team, 'You broke your deal', rules.CHANGE.broken);
  }
  endDeal(this: AppComponent, deal: rules.Deal): void {
    this.rivalPrincipals = { ...this.rivalPrincipals, deals: this.rivalPrincipals.deals.filter(item => item !== deal) };
    const driver = deal.driverId ? this.academyRoster.find(item => item.id === deal.driverId) : undefined;
    if (!driver) return;
    this.academyRoster = this.academyRoster.filter(item => item !== driver);
    this.pushAcademyNews(`${driver.name} goes back to ${deal.team}.`);
  }
  /** This reserve driver belongs to another team. */
  isBorrowedDriver(this: AppComponent, driver: { id: string }): boolean { return this.rivalPrincipals.deals.some(deal => deal.driverId === driver.id); }

  /** You signed somebody of theirs: it is remembered, and they call about it. */
  tookFromRival(this: AppComponent, team: string, kind: rules.SignedKind, name: string): void {
    if (!this.rivalPrincipalTeams().includes(team)) return;
    this.breakDeal(team, kind);
    this.principalRemembers(team, SIGNED[kind](name), rules.CHANGE[kind]);
    if (!this.rivalPrincipals.call && !this.seasonComplete) this.planRivalCall({ kind: 'complaint', cause: kind, about: name, team });
  }
  /** Your answer about another team in the press. */
  pressAboutRival(this: AppComponent, team: string | undefined, response: string): void {
    if (!team) return;
    if (response === 'call-out-rival') this.principalRemembers(team, 'You challenged the team in the press', rules.CHANGE.callOut);
    if (response === 'deflect-rival') this.principalRemembers(team, 'You stayed out of a fight in the press', rules.CHANGE.ignoreBait);
  }
  /** Which of these teams go after your people, with deals and opinions in mind. */
  teamsAfterYou(this: AppComponent, teams: string[], kind: rules.SignedKind): string[] {
    return rules.teamsAfterYou(this.rivalPrincipals, teams, this.seasonYear, kind, team => this.principalName(team));
  }

  /** The same for a list of team cards that may bid for your drivers. */
  cardsAfterYou<T extends { name: string }>(this: AppComponent, cards: T[]): T[] {
    return this.teamsAfterYou(cards.map(card => card.name), 'driver').map(name => cards.find(card => card.name === name)!);
  }

  // ---- Calls -----------------------------------------------------------------------------------------------

  planRivalCall(this: AppComponent, call: Pick<rules.Call, 'kind' | 'about' | 'team' | 'cause' | 'deal'>): void {
    const race = this.completedRaces.length, seed = this.hash(`${this.careerSaveId}|rival-call|${this.seasonYear}|${race}|${call.team}|${call.about}`);
    this.rivalPrincipals = { ...this.rivalPrincipals, lastCall: { year: this.seasonYear, race },
      call: { ...call, principal: this.principalName(call.team), due: addDays(this.careerCalendarDateIso, 1 + seed % 2), year: this.seasonYear, race, version: (seed >>> 4) % 1000, rang: false, later: false, mailId: '' } };
  }

  rivalCallAfterRace(this: AppComponent, race: Race): void {
    if (!this.rivalPrincipalTeams().length) return;
    const { call, lastCall } = this.rivalPrincipals, raced = this.completedRaces.length;
    if (call && (call.year !== this.seasonYear || raced - call.race >= rules.CALL_RACES)) {
      this.rivalPrincipals = { ...this.rivalPrincipals, call: null };
      if (call.rang && this.principalName(call.team) === call.principal) this.principalRemembers(call.team, 'You never called back', rules.CHANGE.silent);
    }
    if (this.rivalPrincipals.call || this.seasonComplete || this.racesLeftThisSeason() < 1) return;
    if (lastCall && lastCall.year === this.seasonYear && raced - lastCall.race < rules.RACES_BETWEEN_CALLS) return;
    const dice = (what: string, sides: number) => this.hash(`${this.careerSaveId}|rival-call|${this.seasonYear}|${race.round}|${what}`) % sides;
    if (dice('chance', 100) >= rules.CALL_CHANCE) return;
    const wish = (dice('deal', 100) < 45 && this.rivalDealWish(dice)) || this.rivalTeaseWish(race, dice) || this.rivalDealWish(dice);
    if (wish) this.planRivalCall(wish);
  }
  /** A deal that makes sense now, from somebody who does not dislike you. */
  rivalDealWish(this: AppComponent, dice: (what: string, sides: number) => number): Pick<rules.Call, 'kind' | 'about' | 'team' | 'deal'> | null {
    const current = this.rivalPrincipals.deals.filter(deal => deal.year === this.seasonYear);
    if (this.racesLeftThisSeason() < 5 || current.length >= rules.MAX_DEALS) return null;
    const teams = this.rivalPrincipalTeams().filter(team => !current.some(deal => deal.team === team) && ['Polite', 'Friendly'].includes(rules.attitude(this.principalScore(team)).label));
    if (!teams.length) return null;
    const team = teams[dice('deal-team', teams.length)];
    const kinds: rules.DealKind[] = ['staff', 'drivers', ...(this.canBorrowReserve() && !current.some(deal => deal.kind === 'reserve') ? ['reserve' as const, 'reserve' as const] : [])];
    const deal = kinds[dice('deal-kind', kinds.length)];
    const seed = dice('reserve-name', 1e6);
    return { kind: 'deal', deal, team, about: deal === 'reserve' ? unusedDriverName(seed, this.takenDriverNames(), RESERVE_NAMES[seed % RESERVE_NAMES.length]) : '' };
  }
  canBorrowReserve(this: AppComponent): boolean { return this.academyReserveCount === 0 && this.academyRoster.length < 5; }
  /** A tease about something that really happened in this race. */
  rivalTeaseWish(this: AppComponent, race: Race, dice: (what: string, sides: number) => number): Pick<rules.Call, 'kind' | 'about' | 'team' | 'cause'> | null {
    const own = race.fantasyResults ?? [], place = (car: { status: string; position: number }) => car.status === 'DNF' || car.position < 1 ? 99 : car.position;
    const best = Math.min(...own.map(place));
    if (!own.length) return null;
    const teams = this.rivalPrincipalTeams().map(team => ({ team, places: (race.results ?? []).filter(car => car.team === team).map(place) })).filter(item => item.places.length);
    const ahead = teams.filter(item => Math.min(...item.places) < best), behind = teams.filter(item => Math.min(...item.places) > best);
    const slow = (race.raceEvents ?? []).some(event => own.some(car => event.startsWith(`SLOW STOP: ${car.name} loses `)));
    const options: [rules.TeaseCause, typeof teams][] = [
      ['slow-stop', slow ? ahead : []], ['win', best === 1 ? behind : []], ['podium', best === 2 || best === 3 ? behind : []], ['retired', own.some(car => car.status === 'DNF') ? teams.filter(item => Math.max(...item.places) < 99) : []],
      ['beat-them', behind.filter(item => item.team === this.seasonRivalTeam)], ['behind-them', teams.filter(item => Math.max(...item.places) < best)],
    ];
    const found = options.find(([, list]) => list.length);
    if (!found) return null;
    const [cause, list] = found;
    const caller = list.find(item => item.team === this.seasonRivalTeam && dice('rival', 2) === 0) ?? list[dice('tease-team', list.length)];
    return { kind: 'tease', cause, team: caller.team, about: racePlace(race.name.replace(/ Grand Prix$/, '')) };
  }

  /** The call you can answer now. */
  openRivalCall(this: AppComponent): rules.Call | null { const { call } = this.rivalPrincipals; return call?.rang && this.rivalPrincipalTeams().includes(call.team) ? call : null; }
  /** Every day: does the phone ring? Never in race week, when you have other things to do. */
  checkRivalCall(this: AppComponent): void {
    const { call } = this.rivalPrincipals;
    if (!call || call.rang || call.due > this.careerCalendarDateIso || this.seasonComplete || this.calendarDaysUntilRaceWeekend <= 0) return;
    // The caller lost the job before the call came.
    if (!this.rivalPrincipalTeams().includes(call.team) || this.principalName(call.team) !== call.principal) { this.rivalPrincipals = { ...this.rivalPrincipals, call: null }; return; }
    this.rivalPrincipals = { ...this.rivalPrincipals, call: { ...call, rang: true, race: this.completedRaces.length } };
    this.rivalCallRinging = true;
  }
  /** A season you let the game play for you: nobody was there to pick up, so it costs nothing. */
  dropMissedCall(this: AppComponent): void { if (this.rivalPrincipals.call && !this.rivalPrincipals.call.later) this.rivalPrincipals = { ...this.rivalPrincipals, call: null }; }
  rivalCallWaits(this: AppComponent): boolean { const call = this.openRivalCall(); return !!call && !call.later; }
  rivalCallAnswers(this: AppComponent): rules.Answer[] { const call = this.openRivalCall(); return stable(this, 'rival-call-answers', call ? rules.callAnswers(call) : []); }
  rivalCallText(this: AppComponent): string { const call = this.openRivalCall(); return call ? rules.callWords(call).text : ''; }
  rivalCallTitle(this: AppComponent): string { const kind = this.openRivalCall()?.kind; return kind === 'deal' ? 'They propose a deal' : kind === 'complaint' ? 'They are not happy' : 'They could not resist'; }
  /** Why an answer cannot be given now. */
  rivalAnswerBlock(this: AppComponent, answer: rules.Answer): string {
    return answer.key === 'accept' && this.openRivalCall()?.deal === 'reserve' && !this.canBorrowReserve() ? 'You have no place for a reserve driver any more.' : '';
  }

  answerRivalCall(this: AppComponent, key: string): void {
    const call = this.openRivalCall(), answer = call && rules.callAnswers(call).find(item => item.key === key);
    if (!call || !answer || this.rivalAnswerBlock(answer)) return;
    this.rivalPrincipals = { ...this.rivalPrincipals, call: null };
    if (key === 'accept') this.makeRivalDeal(call);
    const memory = rules.answerMemory(call, answer);
    if (memory) this.principalRemembers(call.team, memory, answer.change);
    if (answer.morale) for (const asset of this.fantasyDriverAssets) { const name = this.driverName(asset); this.driverMorale[name] = Math.min(100, (this.driverMorale[name] ?? 65) + answer.morale); }
    const mail = this.careerMail.find(item => item.id === call.mailId);
    if (mail) mail.read = true;
    this.rivalCallReply = { team: call.team, text: answer.reply, note: key === 'accept' ? `${rules.dealText(call.deal!)}, until the end of the season.` : answer.morale ? 'Your drivers heard about it, and they love it.' : '' };
    this.principalShown = call.team;
    this.save();
  }
  makeRivalDeal(this: AppComponent, call: rules.Call): void {
    const deal: rules.Deal = { kind: call.deal!, team: call.team, principal: call.principal, year: this.seasonYear };
    if (call.deal === 'reserve') {
      const driver = this.borrowedReserve(call);
      deal.driverId = driver.id;
      this.academyRoster = [...this.academyRoster, driver];
      this.pushAcademyNews(`${driver.name} joins from ${call.team} as reserve driver until the end of the season.`);
    }
    this.rivalPrincipals = { ...this.rivalPrincipals, deals: [...this.rivalPrincipals.deals, deal] };
  }
  /** Ready to race: old enough and with enough licence points. */
  borrowedReserve(this: AppComponent, call: rules.Call): AcademyDriver {
    const seed = this.hash(`${this.careerSaveId}|borrowed-reserve|${call.year}|${call.about}`), rating = 66 + seed % 6, skill = (shift: number) => rating - 2 + (seed >>> shift) % 5;
    return { id: `borrowed-${call.year}-${seed}`, name: call.about, age: 20 + (seed >>> 3) % 4, rating, potential: rating + 4 + (seed >>> 6) % 6, pace: skill(9), consistency: skill(12), racecraft: skill(15), wetWeather: skill(18), scoutingCost: 0,
      trainingFocus: 'pace', trainingProgress: 0, academySeasons: 0, recruitedYear: this.seasonYear, role: 'reserve', experience: 12, pathwayStage: 'reserve-ready', ageLastUpdatedYear: this.seasonYear };
  }
  callBackLater(this: AppComponent): void {
    const call = this.openRivalCall();
    if (!call) return;
    if (!call.later) {
      this.addCareerMail('paddock', 'Paddock office', `${call.team} called`, `${call.principal} tried to reach you. Call back before the second race from now, or the moment is gone.`);
      this.rivalPrincipals = { ...this.rivalPrincipals, call: { ...call, later: true, mailId: this.careerMail[0].id } };
      this.save();
    }
    this.navigateDock('hq', 'career');
  }

  // ---- The seasons -----------------------------------------------------------------------------------------

  /** After the last race of a season: kept deals are remembered, feelings fade and the phone is quiet. */
  closeRivalSeason(this: AppComponent): void {
    for (const deal of this.rivalPrincipals.deals) {
      this.endDeal(deal);
      if (this.principalName(deal.team) === deal.principal) this.principalRemembers(deal.team, 'You kept your deal', rules.CHANGE.kept);
    }
    this.rivalPrincipals = { ...rules.winterFade(this.rivalPrincipals), call: null };
    this.rivalCallRinging = false;
  }

  // ---- The page --------------------------------------------------------------------------------------------

  principalsPageOpen(this: AppComponent): boolean { return this.activeTab === 'career' && this.careerHqTab === 'principals' && !this.leagueView(); }
  openPrincipalsPage(this: AppComponent): void {
    this.principalShown = this.openRivalCall()?.team ?? '';
    this.navigateDock('season', 'principals');
    if (typeof window !== 'undefined') window.scrollTo?.({ top: 0, behavior: 'smooth' });
  }
  principalsHero(this: AppComponent): { section: string; page: string; title: string; sub: string } {
    const call = this.openRivalCall();
    if (call) return { section: 'Phone', page: call.team, title: `“${rules.callWords(call).quote}”`, sub: `${call.principal} is on the line. ${call.kind === 'deal' ? 'There is something to talk about.' : call.kind === 'complaint' ? 'It does not sound friendly.' : 'It sounds like a good mood.'}` };
    return { section: 'Season', page: '', title: 'Rival principals', sub: 'They remember how you treat them' };
  }
  principalRows(this: AppComponent): PrincipalRow[] {
    return stable(this, 'principal-rows', this.rivalPrincipalTeams().map(team => {
      const score = this.principalScore(team), deal = rules.dealWith(this.rivalPrincipals, team, this.seasonYear);
      return { team, color: this.constructors.find(item => item.name === team)!.color, name: this.principalName(team), score, attitude: rules.attitude(score), deal: deal && !this.seasonComplete ? rules.dealText(deal.kind) : '' };
    }).sort((a, b) => b.score - a.score));
  }
  /** The memories on the page: of the caller, of the one you chose, or of the one with the most to remember. */
  principalMemories(this: AppComponent): PrincipalMemories | null {
    const teams = this.rivalPrincipalTeams(), known = (team: string) => this.rivalPrincipals.opinions[this.principalName(team)]?.memories ?? [];
    const team = teams.includes(this.principalShown) ? this.principalShown : this.openRivalCall()?.team ?? [...teams].sort((a, b) => known(b).length - known(a).length)[0];
    if (!team) return null;
    return stable(this, 'principal-memories', { team, name: this.principalName(team), rows: known(team).map(item => { const { label, tone } = rules.feeling(item.change); return { text: item.text, when: this.shortDate(item.iso, true), feeling: label, tone }; }) });
  }
}
