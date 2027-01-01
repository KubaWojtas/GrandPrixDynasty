import type { Race } from '../app.models';
import * as awards from '../domain/awards-evening';
import { racePlace } from '../domain/leagues';
import { surname } from '../domain/storylines';
import { STAFF_KEYS } from '../domain/staff-roles';
import type { AppComponent } from '../app.component';
import { stable } from './dock.feature';

export type AwardPrize = { title: string; detail: string; value: string; good?: boolean; replay?: boolean };
export type AwardsEveningView = { winner: { name: string; detail: string } | null; prizes: AwardPrize[] };
export type SpeechOption = { key: awards.Speech; label: string; effect: string };

const countText = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;
const placeOf = (race: string): string => racePlace(race.replace(/ Grand Prix$/, ''));

/**
 * The awards evening after the last race: prizes for your team and one speech.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class AwardsEveningFeature {
  /** The evening of this season with this team; an empty one when nothing was kept yet. */
  thisEvening(this: AppComponent): awards.AwardsEvening {
    const kept = this.awardsEvening, team = this.selectedCareerConstructorName;
    if (kept.year === this.seasonYear && kept.team === team) return kept;
    const promise = kept.promise && kept.promise.team === team && kept.promise.year >= this.seasonYear ? kept.promise : undefined;
    return { ...awards.newAwardsEvening(this.seasonYear, team), ...(promise ? { promise } : {}) };
  }
  /** Runs before the lap snapshots are dropped. */
  keepForAwards(this: AppComponent, race: Race): void {
    if (!this.careerStarted) return;
    const evening = this.awardsEvening = this.thisEvening();
    awards.keepBest(evening, { name: race.name, circuit: this.nextRace.circuit, laps: race.liveSnapshots ?? [], events: race.raceEvents ?? [],
      own: race.fantasyResults.map(({ name, position, status }) => ({ name, position, out: status === 'DNF' })) });
    this.settleWinPromise(race);
  }
  /** The promise of last year's speech is kept with the first win, and broken after the last race. */
  settleWinPromise(this: AppComponent, race: Race): void {
    const { promise } = this.awardsEvening;
    if (promise?.year !== this.seasonYear || this.careerDismissed) return;
    const winner = race.fantasyResults.find(result => result.position === 1 && result.status !== 'DNF');
    if (!winner && this.completedRaces.length + 1 < this.seasonRaceCount) return;
    delete this.awardsEvening.promise;
    const boss = this.lowerLeague ? 'Team owner' : 'The board';
    if (winner) { this.addCareerMail('management', boss, 'You kept your word', `At the awards evening you promised a win this year, and ${winner.name} delivered it. Nobody here has to remind you any more.`, race.round); return; }
    this.moveBoardTrust(-awards.BROKEN_PROMISE);
    this.addCareerMail('management', boss, 'The win never came', `At the awards evening you promised a win this year. The season is over and there was none. ${this.lowerLeague ? 'Your reputation suffers' : 'The board has less confidence in you'} because of it.`, race.round);
  }
  /** The board's confidence, or in a lower league, which has no board, your reputation. */
  moveBoardTrust(this: AppComponent, change: number): void {
    const moved = (value: number) => Math.max(0, Math.min(100, value + change));
    if (this.leagueState) this.leagueState.reputation = moved(this.leagueState.reputation); else this.boardConfidence = moved(this.boardConfidence);
  }

  awardsEveningOpen(this: AppComponent): boolean { return this.careerStarted && this.seasonComplete && this.showSeasonSummary && !this.thisEvening().seen; }
  /** On to the final tables and the money. */
  leaveAwardsEvening(this: AppComponent): void {
    this.awardsEvening = { ...this.thisEvening(), seen: true };
    this.save();
  }
  /** Only prizes that somebody won. */
  awardsEveningView(this: AppComponent): AwardsEveningView {
    const races = this.completedRaces.filter(race => !race.beforeYou && race.fantasyResults?.length), { pass, comeback } = this.thisEvening();
    const own = races.map(race => race.fantasyResults.map(({ name, position, status, points }) => ({ name, position, points, out: status === 'DNF' })));
    const winner = awards.driverOfTheYear(own), prizes: AwardPrize[] = [];
    const best = races.filter(race => race.fantasyPoints > 0).sort((a, b) => b.fantasyPoints - a.fantasyPoints || a.round - b.round)[0];
    if (best) {
      const finished = best.fantasyResults.filter(car => car.status !== 'DNF').map(car => car.position).sort((a, b) => a - b);
      prizes.push({ title: 'Best team weekend', detail: [placeOf(best.name), finished.map(place => `P${place}`).join(' and ')].filter(Boolean).join(', '), value: countText(best.fantasyPoints, 'point'), good: true });
    }
    if (pass) prizes.push({ title: 'Pass of the year', detail: `${surname(pass.driver)} on ${surname(pass.target)} for P${pass.position}, ${placeOf(pass.race)}, lap ${pass.lap}`, value: '', replay: true });
    if (comeback) prizes.push({ title: 'Best comeback', detail: `${surname(comeback.driver)}, ${placeOf(comeback.race)}`, value: `P${comeback.grid} to P${comeback.finish}` });
    const podiums = own.flat().filter(car => !car.out && car.position > 0 && car.position <= 3).length;
    if (podiums) prizes.push({ title: 'Podiums', detail: 'Both drivers together', value: String(podiums) });
    return stable(this, 'awards-evening', { winner: winner && { name: winner.name, detail: `${countText(winner.points, 'point')}, best finish P${winner.best}` }, prizes });
  }

  /** What you can say. Nothing when the team has dismissed you. */
  speechOptions(this: AppComponent): SpeechOption[] {
    if (this.careerDismissed) return [];
    const trust = this.lowerLeague ? 'Your reputation' : 'The board’s confidence', win = this.lowerLeague ? 'feature race win' : 'Grand Prix win';
    return stable(this, 'awards-speech', [
      { key: 'drivers' as const, label: 'Thank the drivers', effect: `Both get ${awards.SPEECH_LIFT} extra morale.` },
      // A lower league team has no leading staff.
      ...(STAFF_KEYS.some(role => this.staffRoster[role]) ? [{ key: 'factory' as const, label: 'Thank the factory', effect: `Your leading staff trust you more (+${awards.SPEECH_LIFT}).` }] : []),
      { key: 'promise' as const, label: 'Promise a win next year', effect: `${trust} rises by ${awards.SPEECH_LIFT} now. Without a ${win} next season it drops by ${awards.BROKEN_PROMISE}.` },
    ]);
  }
  giveSpeech(this: AppComponent, speech: awards.Speech): void {
    const evening = this.thisEvening();
    if (!this.awardsEveningOpen() || evening.speech || !this.speechOptions().some(option => option.key === speech)) return;
    if (speech === 'drivers') for (const asset of this.fantasyDriverAssets) { const name = this.driverName(asset); this.driverMorale[name] = Math.min(100, this.driverMoraleValue(name) + awards.SPEECH_LIFT); }
    if (speech === 'factory') for (const role of STAFF_KEYS) { const relation = this.staffRelationship(role); if (relation) relation.trust = Math.min(100, relation.trust + awards.SPEECH_LIFT); }
    if (speech === 'promise') this.moveBoardTrust(awards.SPEECH_LIFT);
    this.awardsEvening = { ...evening, speech, ...(speech === 'promise' ? { promise: { year: this.seasonYear + 1, team: evening.team } } : {}) };
    this.save();
  }
}
