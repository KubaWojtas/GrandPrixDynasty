import { Component } from '@angular/core';
import { MAX_LEVEL, type CarArea } from '../domain/car-design';
import { endsWithSeason } from '../domain/contract-expiry';
import { DRIVER_STORIES } from '../domain/driver-stories';
import { areaPromise } from '../domain/story-car-say';
import { leadLetter } from '../domain/story-number-one';
import { retirementOf } from '../domain/retirement';
import type { RunningStory, StoryFacts, StoryPromise } from '../domain/storylines';
import type { AppComponent } from '../app.component';
import type { FantasyAsset, Race, TeammateRelationship } from '../app.models';

const LEAD_POINTS = 20;
/** Share of the races he finished ahead of his teammate, for a team that scores few points. */
const LEAD_SHARE = 0.7;
const LOW_MORALE = 50;
const FALLOUT_FRICTION = 60;
/** Rating points an area has to be behind the next weakest one. */
const WEAK_AREA_GAP = 4;
const clamp = (value: number) => Math.max(0, Math.min(100, value));

/** The six driver stories in the game: when each one fits, and what its endings change. */
@Component({ template: '' })
export class DriverStoriesFeature {
  // ---- When a story fits ------------------------------------------------------------------------------------

  /** The reason to start this story with this person now, or ''. */
  driverStoryCause(this: AppComponent, kind: string, name: string): string {
    const racesLeft = this.racesLeftThisSeason(), done = this.completedRaces.length;
    if (this.seasonComplete || racesLeft < 4) return '';
    if (kind === 'comeback') return this.comebackCause(name);
    const driver = this.storyDriver(name), mate = this.storyTeammate(name);
    if (!driver || !mate) return '';
    const contract = this.contractState(driver), relation = this.driverRelation(name), leaving = this.departureAccepted(driver);
    if (kind === 'number-one') {
      const enoughSeason = done >= Math.ceil(this.seasonRaceCount / 3) && racesLeft >= 10;
      if (!enoughSeason || leaving || contract.role === 'number-one' || endsWithSeason(contract.racesRemaining, racesLeft)) return '';
      const { lead, wins, duels } = this.storyDuels(name);
      return lead < LEAD_POINTS && !(lead >= 0 && duels >= 6 && wins / duels >= LEAD_SHARE) ? '' : contract.role === 'number-two' ? 'support' : 'points';
    }
    if (kind === 'confidence') {
      if (this.driverMoraleValue(name) >= LOW_MORALE || this.driverHealthStatus(name)) return '';
      const accidents = this.completedRaces.slice(-4).filter(race => race.fantasyResults?.some(result => result.name === name && result.status === 'DNF'))
        .map(race => retirementOf(name, race.raceEvents ?? [])?.cause).filter((cause): cause is string => !!cause && !cause.endsWith('failure'));
      return !accidents.length ? '' : accidents.includes('Crash') ? 'crash' : 'contact';
    }
    if (kind === 'fallout') {
      if ((this.garagePair(name, mate)?.friction ?? 0) < FALLOUT_FRICTION) return '';
      const recent = this.completedRaces.slice(-3);
      if (recent.some(race => race.raceEvents?.some(event => event.startsWith('TEAMMATE CONTACT') && event.includes(name) && event.includes(mate)))) return 'contact';
      const place = (race: (typeof recent)[number], who: string) => race.fantasyResults?.find(result => result.name === who && result.status !== 'DNF')?.position ?? NaN;
      return recent.some(race => Math.abs(place(race, name) - place(race, mate)) === 1) ? 'fight' : '';
    }
    if (kind === 'veteran') {
      const age = this.driverCareerProfile(name).age, tired = relation.motivation < 50;
      if (leaving || done < this.seasonRaceCount / 2 || age < 33 || (age < 36 && !tired) || this.contractBusinessOpen(name)) return '';
      return tired ? 'tired' : 'age';
    }
    if (kind === 'car-say') {
      const lastSeason = this.careerSeasonHistory.find(season => season.year === this.seasonYear - 1);
      if (leaving || relation.loyalty < 60 || this.managerEmployerStartYear >= this.seasonYear || !lastSeason?.driverLineup?.includes(name)) return '';
      const [weakest, next] = (['engine', 'aero', 'chassis'] as CarArea[]).map(area => ({ area, strength: this.carAreaStrength(this.selectedCareerConstructorName, area) })).sort((a, b) => a.strength - b.strength);
      return next.strength - weakest.strength >= WEAK_AREA_GAP && this.careerUpgrades[weakest.area] < MAX_LEVEL ? weakest.area : '';
    }
    return '';
  }

  comebackCause(this: AppComponent, name: string): string {
    const target = this.careerDriverMarket.find(driver => driver.name === name), seat = this.storyFreeSeat();
    if (!target || seat < 0 || !this.formerDrivers().includes(name) || this.driverCareerProfile(name).retired || this.agentTalkBlock(name) || this.marketNegotiationDriver?.name === name || this.marketDriverRefusal(target, seat)) return '';
    const facts = this.driverStoryFacts(name);
    if (facts.loyalty < 35 || facts.broken > facts.kept || this.storylines.past.some(item => item.person === name && item.ending === 'angry')) return '';
    if (target.currentTeam === 'Free Agent') return 'seat';
    return endsWithSeason(this.driverContracts[name]?.racesRemaining ?? target.racesRemaining, this.racesLeftThisSeason()) ? 'home' : '';
  }

  /** The reason for the story still stands. */
  driverStoryFits(this: AppComponent, story: RunningStory): boolean {
    if (story.kind === 'comeback') return this.storyFreeSeat() >= 0 && !this.agentTalkBlock(story.person) && this.formerDrivers().includes(story.person) && this.careerDriverMarket.some(driver => driver.name === story.person);
    const driver = this.storyDriver(story.person);
    if (!driver) return false;
    if (story.kind === 'number-one') return this.contractState(driver).role !== 'number-one' && !this.departureAccepted(driver) && this.storyTeammate(story.person) === story.other;
    if (story.kind === 'fallout') return this.storyTeammate(story.person) === story.other;
    return story.kind !== 'veteran' || !this.departureAccepted(driver);
  }

  // ---- What the stories know --------------------------------------------------------------------------------

  storyDriver(this: AppComponent, name: string): FantasyAsset | undefined { return this.storyDrivers().find(asset => this.driverName(asset) === name); }

  storyTeammate(this: AppComponent, name: string): string {
    const mate = this.storyDrivers().find(asset => this.driverName(asset) !== name);
    return mate ? this.driverName(mate) : '';
  }

  /** This season against his teammate: points ahead, and races he finished in front out of those both finished. */
  storyDuels(this: AppComponent, name: string): { lead: number; wins: number; duels: number } {
    const mate = this.storyTeammate(name);
    const place = (race: Race, who: string) => race.fantasyResults?.find(result => result.name === who && result.status !== 'DNF')?.position;
    const both = this.completedRaces.map(race => [place(race, name), place(race, mate)]).filter((pair): pair is [number, number] => !!pair[0] && !!pair[1]);
    return { lead: this.ownDriverPoints(name) - this.ownDriverPoints(mate), wins: both.filter(([his, other]) => his < other).length, duels: both.length };
  }

  /** On points, and with equal points on races finished in front. */
  storyIsAhead(this: AppComponent, name: string): boolean {
    const { lead, wins, duels } = this.storyDuels(name);
    return lead > 0 || (lead === 0 && wins * 2 > duels);
  }

  garagePair(this: AppComponent, a: string, b: string): TeammateRelationship | undefined { return this.teammateRelationships[this.teammateRelationshipKey(a, b)]; }

  /** People who raced for you at this team in an earlier season and not in this one. */
  formerDrivers(this: AppComponent): string[] {
    const names = this.careerSeasonHistory.filter(season => season.year >= this.managerEmployerStartYear).flatMap(season => season.driverLineup ?? []);
    const here = new Set([...this.storyDrivers(), ...this.fantasyDriverAssets].map(asset => this.driverName(asset)));
    return [...new Set(names)].filter(name => !here.has(name) && !this.completedRaces.some(race => race.fantasyResults?.some(result => result.name === name)));
  }

  /** A seat that comes free after this season and has no successor yet, or -1. */
  storyFreeSeat(this: AppComponent): number {
    return this.storyDrivers().findIndex((driver, seat) => endsWithSeason(this.contractState(driver).racesRemaining, this.racesLeftThisSeason())
      && (this.contractState(driver).contractOption ?? 'none') === 'none' && !this.academySuccessorForSeat(seat) && !this.hasPreContractForSeat(seat));
  }

  driverStoryFacts(this: AppComponent, name: string): StoryFacts {
    const teammate = this.storyTeammate(name), relation = this.driverRelation(name);
    return {
      name, team: this.selectedCareerConstructorName, teammate, ambition: relation.ambition,
      personality: this.driverPersonality(name), matePersonality: teammate ? this.driverPersonality(teammate) : '',
      loyalty: relation.loyalty, motivation: relation.motivation, morale: this.driverMoraleValue(name), age: this.driverCareerProfile(name).age,
      ...this.storyDuels(name), budget: this.careerBudget,
      lastYear: Math.max(0, ...this.careerSeasonHistory.filter(season => season.driverLineup?.includes(name)).map(season => season.year)),
      ...this.storyWordKept(name),
    };
  }

  // ---- What an ending changes -------------------------------------------------------------------------------

  endDriverStory(this: AppComponent, story: RunningStory): void {
    const script = DRIVER_STORIES[story.kind], facts = this.driverStoryFacts(story.person);
    const ending = script.ending(story.cause, story.answers, facts, this.storyRoll(story));
    const mail = this.sendStoryMail(story, script.letter(story.cause, ending, facts));
    this.closeStory(story, ending);
    this.applyDriverStory(story, ending);
    this.agentReplyMailId = mail.id;
    this.agentReplyArrived = true;
  }

  applyDriverStory(this: AppComponent, story: RunningStory, ending: string): void {
    const name = story.person, relation = this.driverRelation(name), answer = story.answers[story.answers.length - 1];
    const change = (morale: number, loyalty: number, motivation = 0) => {
      this.driverMorale[name] = clamp(this.driverMoraleValue(name) + morale);
      relation.loyalty = clamp(relation.loyalty + loyalty);
      relation.motivation = clamp(relation.motivation + motivation);
    };
    switch (`${story.kind} ${ending}`) {
      case 'number-one status': change(8, 0); this.addStoryPromise(name, 'lead', 'Number one status in the team', 0); this.giveNumberOne(name); break;
      case 'number-one promise': change(3, 0); this.addStoryPromise(name, 'lead', 'Number one status, if the results still say so after six races', 0); break;
      case 'number-one accepts': change(-2, 0); break;
      case 'number-one angry': {
        change(-10, -8);
        const agent = this.driverAgentProfile(name);
        agent.rivalInterest = clamp(agent.rivalInterest + 20);
        break;
      }
      case 'confidence back': change(18, 4); break;
      case 'confidence slow': change(6, 0); break;
      case 'confidence worse': change(-8, -6); break;
      case 'fallout peace': case 'fallout truce': case 'fallout worse': this.settleFallout(story, ending, answer); break;
      case 'veteran stays': change(3, 3, 8); relation.retirementConcern = clamp(relation.retirementConcern - 20); break;
      case 'veteran last': {
        const driver = this.storyDriver(name)!;
        this.leavesAtSeasonEnd(driver);
        this.contractState(driver).contractOption = 'none';
        for (const mail of this.openContractMails(name)) { mail.action!.resolved = true; mail.action!.result = 'No longer needed: he ends his career after this season.'; }
        for (const choice of this.transferRules.choices) if (choice.driver === name) { const mail = this.careerMail.find(item => item.id === choice.mailId); if (mail?.action) { mail.action.resolved = true; mail.action.result = 'No longer needed: he ends his career after this season.'; } }
        this.transferRules.choices = this.transferRules.choices.filter(choice => choice.driver !== name);
        this.storylines.promises = this.storylines.promises.filter(promise => promise.person !== name || promise.status !== 'open' || promise.type === 'upgrade');
        break;
      }
      case 'car-say promise': change(2, 0, 4); this.addStoryPromise(name, 'upgrade', areaPromise(story.cause), 0, story.cause); if (story.amount) this.storyPartFitted(story.cause); break;
      case 'car-say heard': change(2, 3, 8); break;
      case 'car-say let-down': change(-3, -3, -8); break;
      case 'comeback open': {
        const target = this.careerDriverMarket.find(driver => driver.name === name);
        if (target) target.annualSalary = Math.round(target.annualSalary * (this.storyWordKept(name).kept ? 0.8 : 0.9) / 25_000) * 25_000;
        break;
      }
      case 'comeback elsewhere': change(0, -4); break;
    }
  }

  settleFallout(this: AppComponent, story: RunningStory, ending: string, answer: string): void {
    const mate = story.other ?? '', pair = this.garagePair(story.person, mate);
    const trust = (name: string, points: number) => { const relation = this.driverRelation(name); relation.loyalty = clamp(relation.loyalty + points); };
    if (answer === 'side') { trust(story.person, 5); trust(mate, -4); }
    if (answer === 'defend') { trust(story.person, -4); trust(mate, 5); }
    if (ending === 'worse') trust(mate, -8);
    if (!pair) return;
    pair.friction = clamp(pair.friction + (ending === 'peace' ? -30 : ending === 'truce' ? -12 : 12));
    this.recordTeammateStory(pair, DRIVER_STORIES['fallout'].endings[ending], `${story.person} asked you to step in after trouble with ${mate}.`, ending === 'worse' ? 'negative' : 'positive');
  }

  /** What he decided about his career this season: 'stays', 'last' or ''. */
  veteranDecision(this: AppComponent, name: string): string {
    return this.storylines.past.find(item => item.kind === 'veteran' && item.person === name && item.year === this.seasonYear && ['stays', 'last'].includes(item.ending))?.ending ?? '';
  }

  /** A former driver who said this season that he is open to an offer, or that he no longer is. */
  comebackEnding(this: AppComponent, name: string): string {
    return this.storylines.past.find(item => item.kind === 'comeback' && item.person === name && item.year === this.seasonYear)?.ending ?? '';
  }

  // ---- Number one status ------------------------------------------------------------------------------------

  giveNumberOne(this: AppComponent, name: string): void {
    const driver = this.storyDriver(name), mate = this.storyTeammate(name), other = this.storyDriver(mate);
    if (!driver) return;
    if (other && this.contractState(other).role === 'number-one') this.contractState(other).role = 'equal';
    this.contractState(driver).role = 'number-one';
    const before = this.driverMoraleValue(mate);
    // The old conflict was about the old order.
    if (this.driverContractPolitics?.favouredDriver !== name) this.driverContractPolitics = null;
    // A stand-in has no place in the team to lose.
    if (this.fantasyDriverAssets.some(asset => this.driverName(asset) === mate)) this.triggerDriverContractPolitics(name);
    if (mate && this.driverMoraleValue(mate) === before) this.driverMorale[mate] = clamp(before - 7);
    this.checkLeadPromises();
    this.save();
  }

  /** You made him number one after his mail, and now you undo it. */
  numberOneTakenBack(this: AppComponent, name: string): void {
    const promise = this.storyPromisesFor(name).filter(item => item.type === 'lead' && item.status === 'kept').pop();
    if (promise) this.settleStoryPromise(promise, false);
  }

  /** `raceDone` is true once after every race: then the points and the deadline count too. */
  checkLeadPromises(this: AppComponent, raceDone = false): void {
    for (const promise of this.storylines.promises.filter(item => item.type === 'lead' && item.status === 'open')) {
      if (this.contractStateByName(promise.person).role === 'number-one') this.settleStoryPromise(promise, true);
      else if (raceDone && this.storylines.races > promise.dueRace) this.settleStoryPromise(promise, false);
      else if (raceDone && this.storylines.races === promise.dueRace) this.judgeLead(promise);
    }
  }

  judgeLead(this: AppComponent, promise: StoryPromise): void {
    const mate = this.storyTeammate(promise.person), owed = this.storyIsAhead(promise.person);
    if (!owed) this.storylines.promises = this.storylines.promises.filter(item => item !== promise);
    const letter = this.storyText({ id: `${promise.person}|lead|${this.storylines.races}`, person: promise.person }, leadLetter(promise.person, mate, owed));
    this.addCareerMail('drivers', promise.person, letter.subject, letter.body);
  }
}
