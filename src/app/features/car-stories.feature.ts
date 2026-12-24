import { Component } from '@angular/core';
import { CAR_AREAS, MAX_LEVEL, type CarArea } from '../domain/car-design';
import { CAR_STORIES, refundLetter, STORY_COSTS, type CarFinish, type CarStoryFacts } from '../domain/car-stories';
import { aWeekSooner, partWeeks, stageOf } from '../domain/part-development';
import { retirementOf } from '../domain/retirement';
import { headStartLetter } from '../domain/story-directions';
import * as rules from '../domain/storylines';
import type { RunningStory, StoryEffect } from '../domain/storylines';
import type { AppComponent } from '../app.component';
import type { DevelopmentProject, Race, UpgradeKey } from '../app.models';

type Reason = Pick<RunningStory, 'cause' | 'other' | 'about'>;
const AREA_NAMES: Record<string, string> = { engine: 'engine', aero: 'aerodynamics', chassis: 'chassis', reliability: 'reliability' };
/** Rating points between two areas that count as equally weak. */
const EQUAL_AREAS = 1;
/** Points in the standings that count as close. */
const CLOSE_POINTS = 12;
const HEAD_START_RACES = 8;
/** Seconds a lap for one point of car rating, the same as the pace formula gives it. */
const SECONDS_PER_POINT = 0.58 * 0.035;
/** A head start of at least this size also saves a week. */
const FULL_HEAD_START = 25;
/** Software: nobody makes a second one in the factory. */
const NOT_A_THING = 'energy-deployment';
/** After a failed shortcut the part is this many weeks later. */
const SHORTCUT_REPAIR_WEEKS = 2;
const clamp = (value: number) => Math.max(0, Math.min(100, value));

/** The six car stories in the game: when each one fits, and what its endings change on the car. */
@Component({ template: '' })
export class CarStoriesFeature {
  // ---- When a story fits ------------------------------------------------------------------------------------

  carStorySender(this: AppComponent): string { return this.staffRoster.technicalDirector?.name ?? 'Technical department'; }

  startCarStory(this: AppComponent, kind: string, part?: DevelopmentProject): boolean {
    const wish = { kind, person: this.carStorySender(), year: this.seasonYear };
    const reason = rules.canStart(this.storylines, { ...wish, repeats: true }) ? this.carStoryReason(kind, part) : null;
    if (!reason) return false;
    const story = this.openStory({ ...wish, ...reason, amount: 0 });
    const facts = this.carStoryFacts(story);
    this.sendStoryMail(story, CAR_STORIES[kind].opening(story.cause, facts), CAR_STORIES[kind].options(story.cause, facts));
    return true;
  }

  /** Why this story can start now, or null. */
  carStoryReason(this: AppComponent, kind: string, part?: DevelopmentProject): Reason | null {
    if (kind === 'new-part') return part?.onlyOne ? { cause: 'new', about: part.id } : null;
    if (this.seasonComplete || this.racesLeftThisSeason() < 4 || this.completedRaces.length < 4) return null;
    const own = this.selectedCareerConstructorName;
    if (kind === 'directions') {
      const [weakest, next] = CAR_AREAS.map(area => ({ area, strength: this.carAreaStrength(own, area) })).sort((a, b) => a.strength - b.strength);
      const free = [weakest, next].every(({ area }) => !this.isDevelopmentDisciplineBusy(area) && !this.isDevelopmentDisciplinePlanned(area) && this.careerUpgrades[area] < MAX_LEVEL);
      return free && next.strength - weakest.strength <= EQUAL_AREAS ? { cause: 'equal', about: weakest.area, other: next.area } : null;
    }
    if (kind === 'flaw') {
      const failures = this.recentTechnicalFailures();
      return failures.length >= 2 ? { cause: 'failures', about: failures[failures.length - 1] } : null;
    }
    if (kind === 'shortcut') {
      const project = this.developmentProjects.find(item => !item.onlyOne && !item.tested && item.category !== 'reliability' && item.packageId !== NOT_A_THING && stageOf(item).stage === 'manufacturing' && item.duration - item.progress >= 2);
      const near = this.carStoryRivals(1), before = this.completedRaces.slice(0, -3);
      if (!project) return null;
      const passed = near.find(rival => rival.points > this.teamPointsIn(own) && this.teamPointsIn(rival.name, before) < this.teamPointsIn(own, before));
      const close = near.find(rival => Math.abs(rival.points - this.teamPointsIn(own)) <= CLOSE_POINTS);
      return passed ? { cause: 'passed', about: project.id, other: passed.name } : close ? { cause: 'close', about: project.id, other: close.name } : null;
    }
    if (kind === 'copycat') {
      for (const area of CAR_AREAS) {
        const mine = this.carAreaStrength(own, area);
        if (this.constructors.filter(team => team.name !== own && this.carAreaStrength(team.name, area) > mine).length >= 3) continue;
        const rival = this.carStoryRivals(2).find(team => mine - this.carAreaStrength(team.name, area) >= 2);
        if (rival) return { cause: 'copy', about: area, other: rival.name };
      }
      return null;
    }
    if (kind === 'fia') {
      // A package that already lost most of its gain has nothing left to give up.
      const area = CAR_AREAS.find(key => this.careerPackages[key] && this.careerPackageQuality[key] >= 0.95);
      if (!area) return null;
      const protest = this.storylines.past.find(story => story.kind === 'copycat' && story.year === this.seasonYear && story.answers.includes('protest'));
      if (protest) return { cause: 'rival', about: this.careerPackages[area], other: protest.other };
      return (this.finalFantasyStanding?.position ?? 99) <= 5 ? { cause: 'front', about: this.careerPackages[area] } : null;
    }
    return null;
  }

  /** The question still makes sense. */
  carStoryFits(this: AppComponent, story: RunningStory): boolean {
    if (['new-part', 'shortcut'].includes(story.kind)) return this.developmentProjects.some(project => project.id === story.about);
    if (story.kind === 'directions') return story.waitingFor === 'them' || ![story.about, story.other].some(area => this.isDevelopmentDisciplineBusy(area as UpgradeKey));
    if (story.kind === 'fia') return CAR_AREAS.some(area => this.careerPackages[area] === story.about);
    // Work on a flaw helps the races of this season only.
    return story.kind !== 'flaw' || this.racesLeftThisSeason() > 0;
  }

  /** You paid, and the story ended before the work was done. Extra tests are planned at once, so those are not wasted. */
  refundCarStory(this: AppComponent, story: RunningStory): void {
    const key = story.answers[story.answers.length - 1], price = STORY_COSTS[key];
    if (!price || key === 'tests' || story.waitingFor !== 'them' || story.year !== this.seasonYear) return;
    this.recordFinance(`${price.label} cancelled`, price.cost, 'income');
    if (price.car) this.costCapSpent = Math.max(0, this.costCapSpent - price.cost);
    const letter = this.storyText(story, refundLetter());
    this.addCareerMail('technical', this.carStorySender(), letter.subject, letter.body);
  }

  // ---- What the stories know --------------------------------------------------------------------------------

  /** The parts that failed on your cars in the last five races, oldest first. */
  recentTechnicalFailures(this: AppComponent): string[] {
    return this.completedRaces.slice(-5).flatMap(race => (race.fantasyResults ?? []).filter(result => result.status === 'DNF')
      .map(result => retirementOf(result.name, race.raceEvents ?? [])?.cause ?? '').filter(cause => cause.endsWith(' failure')).map(cause => cause.replace(/ failure$/, '').toLowerCase()));
  }

  teamPointsIn(this: AppComponent, team: string, races: Race[] = this.completedRaces): number {
    const own = team === this.selectedCareerConstructorName;
    return races.reduce((sum, race) => sum + (own ? race.fantasyPoints : race.results.filter(result => result.team === team).reduce((total, result) => total + result.points, 0)), 0);
  }

  /** The teams at most `places` away from you in the standings, the one ahead first. */
  carStoryRivals(this: AppComponent, places: number): { name: string; points: number }[] {
    const table = this.championshipStandings, mine = table.findIndex(row => row.fantasy);
    return table.slice(Math.max(0, mine - places), mine + places + 1).filter(row => !row.fantasy);
  }

  carStoryFacts(this: AppComponent, story: RunningStory): CarStoryFacts {
    const project = this.developmentProjects.find(item => item.id === story.about);
    const item = project ? this.projectPackage(project) : this.developmentPackages.find(candidate => candidate.id === story.about);
    const drivers = this.storyDrivers().map(asset => this.driverName(asset)), holder = project?.onlyOne?.driver ?? '';
    const leader = drivers.find(name => this.storyIsAhead(name)) ?? '';
    const last = this.completedRaces[this.completedRaces.length - 1];
    const finish = (name: string | undefined): CarFinish | null => {
      const result = last?.fantasyResults?.find(entry => entry.name === name);
      return result ? { name: result.name, place: result.status === 'DNF' ? 0 : result.position } : null;
    };
    return {
      part: item?.name.toLowerCase() ?? story.about ?? '', area: AREA_NAMES[story.about ?? ''] ?? '', otherArea: AREA_NAMES[story.other ?? ''] ?? '', rival: story.other ?? '',
      drivers, leader, holder, gain: project?.onlyOne?.gain ?? 0, failures: this.recentTechnicalFailures().length, failure: project ? this.partFailurePercent(project) : 0,
      director: this.staffEffectiveRating('technicalDirector'),
      withPart: holder ? finish(holder) : null, without: holder ? finish(last?.fantasyResults?.find(entry => entry.name !== holder)?.name) : null,
    };
  }

  // ---- What an ending changes -------------------------------------------------------------------------------

  endCarStory(this: AppComponent, story: RunningStory): string {
    const script = CAR_STORIES[story.kind], facts = this.carStoryFacts(story);
    const ending = script.ending(story.cause, story.answers, facts, this.storyRoll(story));
    const mail = this.sendStoryMail(story, script.letter(story.cause, ending, facts));
    this.closeStory(story, ending);
    this.applyCarStory(story, ending);
    return mail.id;
  }

  applyCarStory(this: AppComponent, story: RunningStory, ending: string): void {
    const area = story.about ?? '', project = this.developmentProjects.find(item => item.id === story.about);
    const untilWinter = this.storylines.races + this.racesLeftThisSeason();
    const reliability = (amount: number, untilRace: number, text: string) => this.storylines.effects.push({ type: 'reliability', amount, untilRace, year: this.seasonYear, text });
    switch (`${story.kind} ${ending}`) {
      case 'directions first': this.giveHeadStart(area, FULL_HEAD_START); break;
      case 'directions second': this.giveHeadStart(story.other ?? '', FULL_HEAD_START); break;
      case 'directions split': this.giveHeadStart(area, 10); this.giveHeadStart(story.other ?? '', 10); break;
      case 'directions director': this.giveHeadStart(area, 20); break;
      case 'flaw solved': reliability(4, untilWinter, 'a design flaw was repaired'); break;
      case 'flaw half': reliability(2, untilWinter, 'a design flaw was partly repaired'); break;
      case 'flaw back': case 'flaw patch-failed': reliability(-2, untilWinter, 'a design flaw is still in the car'); break;
      case 'shortcut fragile': case 'shortcut sooner':
        if (ending === 'fragile') reliability(-4, this.storylines.races + 3, 'a new part skipped its last checks');
        if (project) { this.developmentProjects = this.developmentProjects.filter(item => item !== project); this.fitDevelopmentPart(project, this.nextRound); this.launchQueuedDevelopmentProjects(); }
        break;
      case 'shortcut failed': if (project) this.breakAfterShortcut(project); break;
      case 'copycat ahead': this.giveHeadStart(area, FULL_HEAD_START); this.rivalCopies(story); break;
      case 'copycat press': this.teamReputation = clamp(this.teamReputation + 2); this.rivalCopies(story); break;
      case 'copycat sour': this.teamReputation = clamp(this.teamReputation - 2); this.rivalCopies(story); break;
      case 'copycat copied': case 'copycat rejected': this.rivalCopies(story); break;
      case 'fia changed': case 'fia removed': {
        const key = CAR_AREAS.find(item => this.careerPackages[item] === story.about);
        if (!key) break;
        if (ending === 'changed') this.careerPackageQuality[key] = Math.max(0.9, this.careerPackageQuality[key] - 0.05);
        else { this.careerPackages[key] = ''; this.careerPackageQuality[key] = 1; this.storylines.effects.push({ type: 'ban', area: story.about, amount: 0, untilRace: untilWinter, year: this.seasonYear }); }
      }
    }
  }

  /** The part broke on its first run: it is always later than it would have been. */
  breakAfterShortcut(this: AppComponent, project: DevelopmentProject): void {
    const progress = project.progress;
    this.failDevelopmentTest(project, false);
    project.progress = progress;
    project.stages = [project.stages[0], project.stages[1] + SHORTCUT_REPAIR_WEEKS, project.stages[2]];
    project.duration = partWeeks(project.stages);
  }

  /** The rival closes part of the gap in this area. */
  rivalCopies(this: AppComponent, story: RunningStory): void {
    const area = story.about as CarArea, rival = story.other ?? '', design = this.carDesignOf(rival);
    const gap = this.carAreaStrength(this.selectedCareerConstructorName, area) - this.carAreaStrength(rival, area);
    this.carDesigns[rival] = { ...design, [area]: design[area] + Math.max(0, Math.min(1, gap / 2)) };
  }

  // ---- Temporary effects ------------------------------------------------------------------------------------

  activeStoryEffects(this: AppComponent): StoryEffect[] {
    return this.storylines.effects.filter(effect => (effect.type === 'head-start' || effect.year === this.seasonYear) && effect.untilRace > this.storylines.races);
  }

  /** The FIA does not allow this package any more this season. */
  packageBanned(this: AppComponent, id: string): boolean { return this.storylines.effects.some(effect => effect.type === 'ban' && effect.area === id && effect.year === this.seasonYear); }

  storyReliability(this: AppComponent): number {
    return this.activeStoryEffects().reduce((sum, effect) => sum + (effect.type === 'reliability' ? effect.amount : 0), 0);
  }

  /** For the car page: what changes the reliability now, and for how long. */
  storyReliabilityNotes(this: AppComponent): string[] {
    return this.activeStoryEffects().filter(effect => effect.type === 'reliability').map(effect => {
      const races = effect.untilRace - this.storylines.races;
      return `Reliability ${effect.amount > 0 ? '+' : '−'}${Math.abs(effect.amount)} for ${races} more race${races === 1 ? '' : 's'}: ${effect.text ?? 'work on the car'}.`;
    });
  }

  /** The next part for this area is better prepared. A part that is still being designed gets it at once. */
  giveHeadStart(this: AppComponent, area: string, amount: number): void {
    const project = this.developmentProjects.find(item => item.category === area && !item.onlyOne && stageOf(item).stage === 'analysis');
    if (!project) { this.storylines.effects.push({ type: 'head-start', area, amount, untilRace: this.storylines.races + HEAD_START_RACES, year: this.seasonYear }); return; }
    project.headStart = amount;
    if (amount < FULL_HEAD_START) return;
    project.stages = aWeekSooner(project.stages, project.progress);
    project.duration = partWeeks(project.stages);
  }

  /** Uses up the head start for an area: its size in percent, or 0. */
  takeHeadStart(this: AppComponent, area: string): number {
    const effect = this.activeStoryEffects().find(item => item.type === 'head-start' && item.area === area);
    this.storylines.effects = this.storylines.effects.filter(item => item !== effect);
    return effect?.amount ?? 0;
  }

  savesAWeek(this: AppComponent, headStart: number): boolean { return headStart >= FULL_HEAD_START; }

  tellHeadStartResult(this: AppComponent, project: DevelopmentProject, name: string): void {
    const person = this.carStorySender();
    const letter = this.storyText({ id: `${project.id}|head-start`, person }, headStartLetter(name.toLowerCase(), project.failedTests));
    this.addCareerMail('technical', person, letter.subject, letter.body);
  }

  // ---- One new part, two drivers ----------------------------------------------------------------------------

  /** A part passed its test. True when only one is ready for the next race, and the mail about it is sent. */
  holdForOneCar(this: AppComponent, project: DevelopmentProject): boolean {
    const days = this.calendarDaysUntilRaceWeekend;
    // With more than two weeks the factory has time to make two.
    if (this.racesLeftThisSeason() < 2 || project.packageId === NOT_A_THING || this.storyDrivers().some(asset => this.driverHealthStatus(this.driverName(asset)))) return false;
    if (this.seasonComplete || days < 1 || days > 14 || this.storyDrivers().length < 2 || this.qualifyingRound === this.nextRound) return false;
    const gain = this.partRatingGain(project);
    if (gain < 0.3) return false;
    project.onlyOne = { driver: '', gain };
    if (this.startCarStory('new-part', project)) return true;
    delete project.onlyOne;
    return false;
  }

  /** What the car rating gains when this part goes on both cars. */
  partRatingGain(this: AppComponent, project: DevelopmentProject): number {
    const key = project.category, before = this.effectiveConstructorRating, levels = this.careerUpgrades, packages = this.careerPackages;
    if (this.isLevelPart(project)) this.careerUpgrades = { ...levels, [key]: Math.min(MAX_LEVEL, levels[key] + 1) };
    else this.careerPackages = { ...packages, [key]: project.packageId };
    const gain = this.effectiveConstructorRating - before;
    this.careerUpgrades = levels; this.careerPackages = packages;
    return Math.round(gain * 100) / 100;
  }

  /** You chose who races with the only new part. */
  handOutNewPart(this: AppComponent, story: RunningStory, answer: string): void {
    // The answer comes after the race.
    story.replyIso = '9999-12-31';
    const project = this.developmentProjects.find(item => item.id === story.about), drivers = this.storyDrivers().map(asset => this.driverName(asset));
    const leader = drivers.find(name => this.storyIsAhead(name));
    const chosen = answer === 'points' ? leader : drivers.find(name => answer === `give:${name}`);
    if (!project?.onlyOne || !chosen) return;
    project.onlyOne.driver = chosen;
    const other = drivers.find(name => name !== chosen)!;
    const hurt = answer === 'points' ? 1 : other === leader ? 6 : 3;
    this.driverMorale[other] = clamp(this.driverMoraleValue(other) - hurt);
    this.driverMorale[chosen] = clamp(this.driverMoraleValue(chosen) + 2);
  }

  /** Seconds a lap for the driver who has the only new part. */
  newPartPace(this: AppComponent, name: string): number {
    return -this.developmentProjects.reduce((sum, project) => sum + (project.onlyOne?.driver === name ? project.onlyOne.gain : 0), 0) * SECONDS_PER_POINT;
  }

  /** The race with one new part is over: the mail about it, and from now on both cars have it. */
  finishOneCarRace(this: AppComponent): void {
    for (const project of this.developmentProjects.filter(item => item.onlyOne)) {
      const story = this.storylines.running.find(item => item.about === project.id && item.kind === 'new-part');
      if (story) {
        const question = this.careerMail.find(mail => mail.id === story.mailId);
        if (question?.action && !question.action.resolved) { question.action.resolved = true; question.action.result = 'The race is over, so this no longer needs an answer.'; }
        if (!story.answers.length) story.answers.push('silence');
        this.endCarStory(story);
      }
      this.developmentProjects = this.developmentProjects.filter(item => item !== project);
      this.fitDevelopmentPart(project, this.completedRaces.length);
    }
    this.launchQueuedDevelopmentProjects();
  }
}
