import * as carDamage from '../domain/car-damage';
import * as mindset from '../domain/driver-mindset';
import * as relations from '../domain/driver-relationships';
import * as character from '../domain/driver-character';
import * as homeCrowd from '../domain/home-crowd';
import * as livePitPlan from '../domain/live-pit-plan';
import type { Race, RaceLapSnapshot } from '../app.models';
import * as managerRules from '../domain/manager';
import type { AppComponent } from '../app.component';

type LiveCar = RaceLapSnapshot['entries'][number];

/** From this friction on, two teammates are no longer on speaking terms. */
const TENSE_GARAGE = 60;

/**
 * Personality, mood and garage tension on track, for your drivers and the rivals, and the contact that comes from it.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class DriverMindsetFeature {
  /** How much the title fight weighs on this driver in the next race, from 0 to 1. */
  driverTitlePressure(this: AppComponent, name: string): number {
    const rounds = this.calendar.length, roundsLeft = rounds - this.completedRaces.length;
    if (roundsLeft <= 0 || roundsLeft > rounds / 3) return 0;
    const standings = this.driverStandings, points = standings.find(row => row.name === name)?.points;
    return points === undefined ? 0 : mindset.titlePressure({ points, leader: standings[0].points, second: standings[1]?.points ?? 0, roundsLeft, rounds });
  }
  /** The same for a whole career, apart from what mentoring changes. Only that change is in the save. */
  driverHiddenScores(this: AppComponent, name: string): character.HiddenScores {
    return character.hiddenScores(name, this.hash(`driver-personality|${name}`), this.hash(`${this.careerSaveId}|${name}|character`), this.driverCareerProfiles[name]?.characterShift);
  }
  driverCharacterMix(this: AppComponent, name: string): ReturnType<typeof character.personalityMix> {
    return character.personalityMix(this.driverHiddenScores(name), this.driverCareerProfiles[name]?.age);
  }
  /** A mix of personalities, unless events in your team have pushed the driver into one of them. */
  driverStyle(this: AppComponent, name: string): mindset.OnTrackStyle {
    const personality = this.driverPersonality(name);
    return this.driverCharacterMix(name)[0].personality === personality ? character.mixedStyle(this.driverHiddenScores(name), this.driverCareerProfiles[name]?.age) : mindset.drivingStyle(personality);
  }
  /** How much the crowd weighs on this driver in the next race: only in F1, and only in his own country. */
  driverHomePressure(this: AppComponent, name: string): number {
    return !this.leagueState && !this.seasonComplete && this.nextRace.country === homeCrowd.homeCountry(name) ? homeCrowd.HOME_PRESSURE : 0;
  }
  /** His composure, with what his traits change. */
  driverNerve(this: AppComponent, name: string): number {
    return this.driverAttributeValue(name, 'composure', this.driverRatingForName(name)) + this.traitEdge(name, 'composure');
  }
  driverPressurePace(this: AppComponent, name: string): number {
    const pressure = mindset.totalPressure(this.driverTitlePressure(name), this.driverHomePressure(name));
    return pressure ? mindset.pressurePace(this.driverPersonality(name), this.driverNerve(name), pressure, this.driverStyle(name)) : 0;
  }
  /** What the next race means for those of your drivers who are at home there, or ''. */
  homeRaceLine(this: AppComponent): string {
    return this.fantasyDriverAssets.map(asset => this.driverName(asset)).filter(name => this.driverHomePressure(name)).map(name => {
      const title = this.driverTitlePressure(name), added = mindset.totalPressure(title, this.driverHomePressure(name)) - title;
      return homeCrowd.homeLine(name, this.driverPersonality(name), this.driverNerve(name), added, this.driverStyle(name));
    }).join(' ');
  }
  /** What a podium or a retirement in his own country adds to a driver's mood. */
  homeMorale(this: AppComponent, race: Race, name: string): number {
    const car = [...(race.fantasyResults ?? []), ...(race.results ?? [])].find(result => result.name === name);
    return car && !this.leagueState && race.country && race.country === homeCrowd.homeCountry(name) ? homeCrowd.homeMorale(car.position, car.status === 'DNF') : 0;
  }
  /** Mood, pressure and fitness of a rival, in seconds a lap. Your own drivers use driverLapTimeAdjustment. */
  rivalLapTimeAdjustment(this: AppComponent, name: string): number {
    return mindset.moralePace(this.driverMoraleValue(name)) + this.driverPressurePace(name) + this.driverHealthPenalty(name);
  }
  /** What every driver brings to the grid. Fixed at the start of the race. */
  driverMindsFor(this: AppComponent, names: readonly string[]): Record<string, mindset.DriverMind> {
    return Object.fromEntries(names.map(name => [name, { personality: this.driverPersonality(name), morale: this.driverMoraleValue(name), pressure: this.driverTitlePressure(name), ...(this.driverHomePressure(name) ? { home: this.driverHomePressure(name) } : {}), style: this.driverStyle(name) }]));
  }
  driverMind(this: AppComponent, name: string): mindset.DriverMind {
    return this.pendingRace?.driverMinds?.[name] ?? { personality: this.driverPersonality(name), morale: this.driverMoraleValue(name), pressure: 0, style: this.driverStyle(name) };
  }
  driverPersonalityOnTrack(this: AppComponent, name: string): string {
    return mindset.drivingStyle(this.driverPersonality(name)).note;
  }
  /** What the driver's mood does, for example "0.05s a lap quicker, fewer mistakes". */
  driverMoodOnTrack(this: AppComponent, name: string): string {
    const pace = mindset.moralePace(this.driverMoraleValue(name));
    return Math.abs(pace) < 0.015 ? 'no effect on track' : `${Math.abs(pace).toFixed(2)}s a lap ${pace < 0 ? 'quicker, fewer mistakes' : 'slower, more mistakes'}`;
  }
  /** Friction between two teammates, from 0 to 100. */
  garageFriction(this: AppComponent, a: string, b: string): number {
    return this.teammateRelationships[this.teammateRelationshipKey(a, b)]?.friction ?? mindset.startingFriction(this.driverPersonality(a), this.driverPersonality(b));
  }
  damageTag(this: AppComponent, car: LiveCar): string {
    return (car.damage ?? []).map(item => `${carDamage.PART_NAMES[item.part].toUpperCase()}${car.fantasy && item.part !== 'tyre' ? ` +${item.secondsPerLap.toFixed(1)}s` : ''}`).join(' · ');
  }
  /** Seconds a lap that a new front wing wins back for this driver right now. */
  wingRepairGain(this: AppComponent, name: string | undefined): number {
    return carDamage.repairablePace(this.liveRaceLapSnapshot?.entries.find(entry => entry.name === name)?.damage);
  }
  /** Puts new damage on a car and in the race log. A broken suspension ends its race. Returns true when the car is out. */
  damageCar(this: AppComponent, planned: RaceLapSnapshot, race: Race, car: LiveCar, hit: carDamage.CarDamage, cause: string): boolean {
    if (carDamage.endsRace(hit)) {
      this.logLiveRaceEvent(planned, race, `${car.name} retires on lap ${planned.lap} with broken suspension ${cause}.`);
      this.withdrawFromPlan(race, car, planned.lap);
      car.status = 'DNF';
      return true;
    }
    car.damage = carDamage.addDamage(car.damage, hit);
    this.logLiveRaceEvent(planned, race, `DAMAGE: ${car.name} has ${carDamage.describeDamage(hit)} on lap ${planned.lap} ${cause}; ${carDamage.damageConsequence(hit)}.`);
    return false;
  }
  /** A car that drops out has no more pit stops, penalties or mistakes: take what was planned for it out of the race. */
  withdrawFromPlan(this: AppComponent, race: Race, car: { name: string; fantasy: boolean }, lap: number): void {
    const cancelled = new Set(livePitPlan.withdrawCar(race.liveSnapshots ?? [], car, lap));
    race.raceEvents = (race.raceEvents ?? []).filter(event => !cancelled.has(event));
  }
  /** Who the pit wall wants in front when one teammate catches the other. */
  teammateOrder(this: AppComponent, ahead: LiveCar, behind: LiveCar): 'none' | 'let-by' | 'hold' {
    if (ahead.fantasy) {
      if (this.teamOrderPolicy === 'equal') return 'none';
      const lead = this.fantasyDriverAssets[this.teamOrderPolicy === 'driver1-priority' ? 0 : 1];
      return (lead?.displayName || lead?.name) === behind.name ? 'let-by' : 'hold';
    }
    // A rival team backs the driver who is still in the title fight when the other one is not.
    const front = this.driverMind(ahead.name).pressure, back = this.driverMind(behind.name).pressure;
    return back > 0 && front === 0 ? 'let-by' : front > 0 && back === 0 ? 'hold' : 'none';
  }
  /** A car wants to pass the car in front and a fight follows. Returns the contact it led to, if any. */
  rollFightContact(this: AppComponent, ahead: LiveCar, behind: LiveCar, i: { ease: number; lap: number; wet: boolean; seedKey: string; teammates: boolean; fighting: boolean }): carDamage.Contact | null {
    const mode = behind.fantasy && this.battleModeFor(behind.name) === 'attack' ? 1.4 : behind.fantasy && this.battleModeFor(behind.name) === 'defend' ? 0.7 : 1;
    const feud = this.paddockDriverRelationships[this.paddockRelationshipKey(ahead.name, behind.name)]?.tension ?? 18;
    const heat = mode * (i.teammates ? (i.fighting ? 1.8 : 0.5) : 1 + Math.max(0, feud - 30) / 100);
    const [attacker, defender] = [behind, ahead].map(car => mindset.contactFactor(this.driverMind(car.name)));
    const random = this.hashRandom(`contact-${i.seedKey}-${behind.name}-${ahead.name}`);
    const chance = carDamage.contactChance({ attacker, defender, racecraft: this.driverAttributeValue(behind.name, 'racecraft', behind.driverRating ?? 80), ease: i.ease, lap: i.lap, wet: i.wet, heat });
    return random() < chance ? carDamage.rollContact(random, i.lap) : null;
  }
  /** Two cars touch: time lost, damage, perhaps a penalty or a retirement. Returns true when a car is out. */
  applyContact(this: AppComponent, planned: RaceLapSnapshot, race: Race, ahead: LiveCar, behind: LiveCar, contact: carDamage.Contact): boolean {
    const teammates = ahead.team === behind.team && ahead.fantasy === behind.fantasy;
    this.logLiveRaceEvent(planned, race, `${teammates ? 'TEAMMATE CONTACT' : 'CONTACT'}: ${behind.name} and ${ahead.name} touch on lap ${planned.lap} while fighting for position.`);
    behind.elapsedSeconds = (behind.elapsedSeconds ?? 0) + contact.attackerLoss;
    ahead.elapsedSeconds = (ahead.elapsedSeconds ?? 0) + contact.defenderLoss;
    const behindOut = !!contact.attacker && this.damageCar(planned, race, behind, contact.attacker, `after contact with ${ahead.name}`);
    const aheadOut = !!contact.defender && this.damageCar(planned, race, ahead, contact.defender, `after contact with ${behind.name}`);
    if (contact.penaltySeconds && !teammates && !behindOut) this.logLiveRaceEvent(planned, race, `PENALTY: ${behind.name} receives a ${contact.penaltySeconds}-second time penalty for causing a collision with ${ahead.name} on lap ${planned.lap}.`);
    return behindOut || aheadOut;
  }
  /** Where a driver should finish with this car: the order of the field on pace alone. */
  expectedFinish(this: AppComponent, race: Race, name: string): number | undefined {
    const cars = race.liveSnapshots?.[race.liveSnapshots.length - 1]?.entries ?? [];
    const pace = cars.find(car => car.name === name)?.paceRating;
    return pace === undefined ? undefined : 1 + cars.filter(car => (car.paceRating ?? 0) > pace).length;
  }
  /** Mood from his strongest rivalry with a driver of another team: a little up when he finished ahead of him, a little down behind him. */
  rivalMorale(this: AppComponent, race: Race, name: string): number {
    const cars = new Map([...(race.results ?? []), ...(race.fantasyResults ?? [])].map(car => [car.name, car])), own = cars.get(name);
    const found = relations.strongestRival(name, Object.values(this.paddockDriverRelationships), new Set([...cars.values()].filter(car => car.team !== own?.team).map(car => car.name))), rival = found && cars.get(found.rival);
    if (!own || !rival || own.status === 'DNF' || rival.status === 'DNF' || own.position <= 0 || rival.position <= 0) return 0;
    return own.position < rival.position ? relations.RIVAL_MORALE : -relations.RIVAL_MORALE;
  }
  /** After a race: the mood of every rival driver and the tension in every rival garage. */
  settleRivalGarages(this: AppComponent, race: Race): void {
    const own = new Set(this.fantasyDriverAssets.map(asset => asset.displayName || asset.name));
    const current = new Set<string>();
    const garages = new Map<string, typeof race.results>();
    for (const result of race.results) if (!own.has(result.name)) garages.set(result.team, [...(garages.get(result.team) ?? []), result]);
    for (const [team, results] of garages) {
      for (const result of results) {
        const mate = results.find(other => other !== result);
        this.driverMorale[result.name] = managerRules.softenedMorale(this.driverMoraleValue(result.name), mindset.moraleAfterRace({ morale: this.driverMoraleValue(result.name), finish: result.position, dnf: result.status === 'DNF',
          expected: this.expectedFinish(race, result.name) ?? result.position, beatTeammate: mate && mate.status !== 'DNF' ? result.position < mate.position : undefined, extra: this.rivalMorale(race, result.name) + this.homeMorale(race, result.name) }), this.managerStatOf(team, 'people'));
      }
      if (results.length !== 2) continue;
      const [a, b] = results, key = this.teammateRelationshipKey(a.name, b.name);
      current.add(key);
      const pair = this.teammateRelationships[key] ??= { driverA: a.name, driverB: b.name, respect: 52, trust: 50, friction: this.garageFriction(a.name, b.name), sharedPodiums: 0, incidents: 0, events: 0, lastProcessedKey: '', latestStory: 'A new teammate relationship is taking shape.', history: [] };
      const together = (prefix: string) => (race.raceEvents ?? []).some(event => event.startsWith(prefix) && event.includes(a.name) && event.includes(b.name));
      const contact = together('TEAMMATE CONTACT:'), bothFinished = a.status !== 'DNF' && b.status !== 'DNF', before = pair.friction;
      const characterA = this.driverPersonality(a.name), characterB = this.driverPersonality(b.name);
      pair.friction = mindset.frictionAfterRace({ friction: pair.friction, start: mindset.startingFriction(characterA, characterB), a: characterA, b: characterB,
        places: bothFinished ? Math.abs(a.position - b.position) : null, contact, helped: together('TEAMMATE HELP:'), sharedPodium: bothFinished && a.position <= 3 && b.position <= 3 });
      if (contact) pair.incidents++;
      const story = contact ? `${a.name} and ${b.name} hit each other at ${race.name}. The ${team} garage is tense.`
        : before < TENSE_GARAGE && pair.friction >= TENSE_GARAGE ? `${a.name} and ${b.name} are no longer on speaking terms at ${team}. Expect them to fight each other on track.` : '';
      if (!story) continue;
      pair.latestStory = story;
      this.paddockDramaNews = [`Trouble at ${team}: ${story}`, ...this.paddockDramaNews].slice(0, 12);
    }
    // Rival pairs that no longer share a garage are forgotten; your own pairs have a history and are kept.
    this.teammateRelationships = Object.fromEntries(Object.entries(this.teammateRelationships).filter(([key, pair]) => current.has(key) || pair.events > 0 || own.has(pair.driverA) || own.has(pair.driverB)));
  }
}
