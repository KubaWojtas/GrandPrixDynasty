import { strongestRival } from '../domain/driver-relationships';
import { radioNow, type RadioMessage } from '../domain/driver-radio';
import { skyOn } from '../domain/race-weather';
import { type PodiumStory, podiumStory } from '../domain/podium';
import type { AppComponent } from '../app.component';
import { evaluateWeekendGoal } from '../domain/weekend-goals';
import { commentaryForEvent, commentaryHash, personaFor, personaLabel, radioLine, type CommentaryLine, type DriverPersona } from '../domain/race-commentary';

const feedCache = new WeakMap<object, { key: string; lines: CommentaryLine[] }>();

/** The message on each lap, so it is worked out only once. */
const radioOnLap = new WeakMap<object, (RadioMessage & { short: string }) | null>();
/** From this friction your two drivers do not ask each other nicely. */
const TENSE_FRICTION = 55;

/**
 * Live commentary feed for the race view: broadcast lines for what happens on track,
 * plus radio messages from your own drivers in their own voice.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class RaceCommentaryFeature {
  /** Newest first, up to the lap currently shown. Cached so the template sees a stable list between checks. */
  liveCommentaryFeed(this: AppComponent): CommentaryLine[] {
    const race = this.pendingRace;
    if (!race?.liveSnapshots?.length || this.liveRaceLap <= 0) return [];
    const shown = race.liveSnapshots.filter(snap => snap.lap <= this.liveRaceLap);
    const last = shown[shown.length - 1];
    const key = `${race.simulationSeed ?? race.name}|${this.liveRaceLap}|${last?.events.length ?? 0}|${last?.entries.map(entry => `${entry.name}${entry.position}${entry.status}${entry.pitStops}`).join(',')}`;
    const cached = feedCache.get(this);
    if (cached && cached.key === key) return cached.lines;
    const goal = this.currentWeekendGoal();
    const goalCheck = goal ? (entries: (typeof shown)[number]['entries']) => evaluateWeekendGoal(goal, entries.map(entry => ({ name: entry.name, team: entry.team, position: entry.position, status: entry.status, fantasy: entry.fantasy, grid: entry.startingGridPosition })), this.seasonRivalTeam).met : null;
    const lines = this.buildCommentary(race.name, race.totalLaps ?? shown.length, shown, goal && goalCheck ? { title: goal.title, check: goalCheck } : null).reverse().slice(0, 60);
    feedCache.set(this, { key, lines });
    return lines;
  }

  buildCommentary(this: AppComponent, raceName: string, totalLaps: number, snapshots: { lap: number; entries: { name: string; position: number; status: string; pitStops: number; fantasy: boolean; damage?: readonly unknown[] }[]; events: string[] }[], goal: { title: string; check: (entries: any[]) => boolean } | null = null): CommentaryLine[] {
    const lines: CommentaryLine[] = [];
    const grandPrix = /grand prix$/i.test(raceName) ? raceName : `${raceName} Grand Prix`;
    const radio = (driver: string, moment: Parameters<typeof radioLine>[1], lap: number) => lines.push({ id: `r-${driver}-${moment}-${lap}`, lap, tone: 'radio', text: radioLine(driver, moment, `${raceName}-${lap}`, this.driverVoice(driver)), own: true, speaker: driver });
    let previousEvents = new Set<string>();
    let previous: (typeof snapshots)[number] | null = null;
    let goalMet: boolean | null = null;
    for (const snap of snapshots) {
      const own = snap.entries.filter(entry => entry.fantasy).map(entry => entry.name);
      if (snap.lap === 1) {
        const leader = snap.entries[0]?.name;
        lines.push({ id: `start-${raceName}`, lap: 1, tone: 'flag', own: false, text: pick([`Lights out and away we go at the ${grandPrix}!`, `It's lights out for the ${grandPrix} — and they're away cleanly!`, `The ${grandPrix} is underway!`], raceName) });
        if (leader) lines.push({ id: `start-lead-${raceName}`, lap: 1, tone: 'lead', own: own.includes(leader), text: `${leader} leads at the end of the opening lap.` });
      }
      for (const event of snap.events) {
        if (previousEvents.has(event)) continue;
        const lapMatch = event.match(/on lap (\d+)/i);
        if (lapMatch && Number(lapMatch[1]) > snap.lap) continue;
        const line = commentaryForEvent(event, snap.lap, own);
        if (line) lines.push(line);
        if (/SAFETY CAR deployed/i.test(event) && own[0]) radio(own[commentaryHash(event) % own.length], 'safety-car', snap.lap);
      }
      previousEvents = new Set(snap.events);
      if (previous) {
        const leaderNow = snap.entries.find(entry => entry.status !== 'DNF')?.name;
        const leaderBefore = previous.entries.find(entry => entry.status !== 'DNF')?.name;
        if (leaderNow && leaderBefore && leaderNow !== leaderBefore) {
          lines.push({ id: `lead-${snap.lap}`, lap: snap.lap, tone: 'lead', own: own.includes(leaderNow), text: pick([`${leaderNow} takes the lead from ${leaderBefore}!`, `New leader: ${leaderNow} is now at the front.`, `${leaderBefore} loses the lead — ${leaderNow} is in front!`], `${leaderNow}-${snap.lap}`) });
          if (own.includes(leaderNow)) radio(leaderNow, 'lead', snap.lap);
        }
        for (const entry of snap.entries.filter(item => item.fantasy)) {
          const before = previous.entries.find(item => item.name === entry.name);
          if (!before) continue;
          if (entry.status === 'DNF' && before.status !== 'DNF') { radio(entry.name, 'retire', snap.lap); continue; }
          if (entry.status === 'DNF') continue;
          if ((entry.damage?.length ?? 0) > (before.damage?.length ?? 0)) radio(entry.name, 'damage', snap.lap);
          if (entry.pitStops > before.pitStops) { radio(entry.name, 'pit', snap.lap); continue; }
          const delta = before.position - entry.position;
          if (before.position > 10 && entry.position <= 10) lines.push({ id: `pts-in-${entry.name}-${snap.lap}`, lap: snap.lap, tone: 'position', own: true, text: `${entry.name} moves into the points in P${entry.position}!` });
          else if (before.position <= 10 && entry.position > 10) lines.push({ id: `pts-out-${entry.name}-${snap.lap}`, lap: snap.lap, tone: 'position', own: true, text: `${entry.name} drops out of the points to P${entry.position}.` });
          else if (Math.abs(delta) >= 2) lines.push({ id: `pos-${entry.name}-${snap.lap}`, lap: snap.lap, tone: 'position', own: true, text: delta > 0 ? `${entry.name} is flying — up ${delta} places to P${entry.position}.` : `${entry.name} is going backwards, down ${-delta} to P${entry.position}.` });
          if (delta >= 2 || (delta >= 1 && commentaryHash(`${entry.name}-${snap.lap}`) % 3 === 0)) radio(entry.name, 'gain', snap.lap);
          else if (delta <= -2) radio(entry.name, 'loss', snap.lap);
        }
      }
      if (goal && snap.lap >= 3) {
        const met = goal.check(snap.entries);
        if (goalMet !== null && met !== goalMet) lines.push({ id: `goal-${snap.lap}`, lap: snap.lap, tone: met ? 'lead' : 'incident', own: true, text: met ? `Weekend goal on course: ${goal.title}!` : `The weekend goal is slipping away: ${goal.title}.` });
        goalMet = met;
      }
      if (snap.lap >= totalLaps) {
        const winner = snap.entries.find(entry => entry.status !== 'DNF')?.name;
        if (winner) lines.push({ id: `flag-${raceName}`, lap: snap.lap, tone: 'flag', own: own.includes(winner), text: `Chequered flag! ${winner} wins the ${grandPrix}!` });
        for (const entry of snap.entries.filter(item => item.fantasy && item.status !== 'DNF' && item.position <= 10)) radio(entry.name, 'points', snap.lap);
      }
      previous = snap;
    }
    return lines;
  }

  /** Radio personality shown next to your drivers in the live race. */
  driverVoice(this: AppComponent, name: string): DriverPersona { return personaFor(this.driverPersonality(name), name); }
  driverRadioPersona(this: AppComponent, name: string): string { return personaLabel(this.driverVoice(name)); }

  /** What one of your drivers says on the radio now, or null. It only follows the race and changes nothing in it. */
  driverRadio(this: AppComponent): (RadioMessage & { short: string }) | null {
    const race = this.pendingRace, laps = (race?.liveSnapshots ?? []).slice(0, Math.max(0, this.liveRaceLap)), now = laps.at(-1);
    if (!race || !this.liveRaceActive || !now) return null;
    // Worked out once a lap: it goes through your whole career.
    const known = radioOnLap.get(now);
    if (known !== undefined) return known;
    const past = this.ownRaces(), league = this.leagueState?.id ?? '', here = past.filter(item => item.year === this.seasonYear - 1 && item.league === league && item.race === `${this.nextRace.name} Grand Prix`);
    const others = new Set(now.entries.filter(car => !car.fantasy).map(car => car.name)), sky = this.skyOf(race), pair = this.teammateRelationship();
    const message = radioNow(laps, {
      key: `${race.simulationSeed}`, laps: race.totalLaps ?? 57, tense: !!pair && pair.friction >= TENSE_FRICTION,
      quiet: lap => !!this.neutralisationOnLap(race, lap), rainStarts: lap => lap > 1 && skyOn(sky, lap) > 0 && skyOn(sky, lap - 1) === 0,
      drivers: this.liveOwnCars.map(({ name }) => ({
        name, voice: this.driverVoice(name), rival: strongestRival(name, Object.values(this.paddockDriverRelationships), others)?.rival, readsRain: this.hasTrait(name, 'reads-the-rain'),
        outHereLastYear: here.some(item => item.own.some(car => car.name === name && car.out)), hadPodium: past.some(item => item.own.some(car => car.name === name && !car.out && car.position <= 3)),
      })),
    });
    const shown = message && { ...message, short: message.driver.split(' ').slice(-1)[0] };
    radioOnLap.set(now, shown);
    return shown;
  }

  trackCommentary(this: AppComponent, _index: number, line: CommentaryLine): string { return line.id; }

  get racePodiumStory(): PodiumStory | null { const self = this as unknown as AppComponent; const race = self.lastRaceSummary; return race ? podiumStory(race.name, [...(race.results ?? []), ...(race.fantasyResults ?? [])], name => self.driverVoice(name)) : null; }
}

function pick<T>(options: T[], key: string): T { return options[commentaryHash(key) % options.length]; }
