import { nextCarHelp, tunnelHelp } from '../domain/staff-roles';
import { carSeconds } from '../domain/car-seconds';
import type { RivalTeamProfile, UpgradeKey } from '../app.models';
import * as carParts from '../domain/car-parts';
import type { CarWork, DevelopmentStep, PartRisk } from '../domain/car-parts';
import type { AppComponent } from '../app.component';
import * as carDesign from '../domain/car-design';
import type { CarArea, CarDesign } from '../domain/car-design';
import * as nextCar from '../domain/next-car';
import { RIVAL_DELAY_RACES, RIVAL_FAILURE_CHANCE, feedbackHelp } from '../domain/part-development';

/**
 * The life of every car over the seasons: its strengths per area, the cost cap, the winter between two cars, major
 * rule changes and the upgrades rivals bring to the races. The rules themselves are in domain/car-design.ts.
 * Mixed into AppComponent (see app.component.ts): each method runs with `this` bound to the component.
 */
export class CarSeasonFeature {
  /** A team's design; a team without a stored one gets the design that fits its starting rating. */
  carDesignOf(this: AppComponent, teamName: string, baseRating?: number): CarDesign {
    return this.carDesigns[teamName]
      ?? carDesign.startingDesign(teamName, baseRating ?? this.constructors.find(team => team.name === teamName)?.rating ?? 80);
  }

  /** What this season's parts add to a team's car. */
  carWorkOf(this: AppComponent, teamName: string): CarWork { return carParts.workOf(this.carPartsOf(teamName)); }

  /** Seconds a lap this season's parts give more or less at a circuit than on an average track. */
  partsTrackFit(this: AppComponent, teamName: string, circuit: { power: number; downforce: number }): number {
    return this.careerStarted ? carParts.partsTrackSeconds(this.carPartsOf(teamName), circuit) : 0;
  }

  /** One area's strength on the scale of the car ratings. Never shown: the screens speak in seconds. */
  carAreaStrength(this: AppComponent, teamName: string, area: CarArea): number {
    const own = teamName === this.selectedCareerConstructorName;
    return Math.round(Math.max(35, Math.min(99, carDesign.areaStrength(this.carDesignOf(teamName), this.carWorkOf(teamName), area, own ? this.regulationEfficiency(area) : 1))));
  }

  /** Whether the team can pay for car development: the money must be there and it must fit under the cost cap. */
  canSpendOnCar(this: AppComponent, cost: number): boolean {
    return this.careerBudget >= cost && this.costCapLeft >= cost;
  }

  carSpendingProblem(this: AppComponent, cost: number): string {
    return this.costCapLeft < cost
      ? `This does not fit under the cost cap: €${(this.costCapLeft / 1_000_000).toFixed(1)}m of development spending is left for ${this.seasonYear}.`
      : 'Not enough funds for this development work.';
  }

  /** Books development work as an expense and counts it towards the cost cap. */
  recordCarSpending(this: AppComponent, label: string, cost: number): void {
    this.recordFinance(label, cost, 'expense');
    this.costCapSpent += Math.max(0, Math.round(cost));
  }

  /** The division of the work a team uses this month. Rivals follow their character, and start early when big new rules come. */
  workSplitOf(this: AppComponent, teamName: string): nextCar.WorkSplit {
    if (teamName === this.selectedCareerConstructorName) return this.workPlan.now;
    const philosophy = this.rivalTeamPhilosophy(teamName), specialist = philosophy === 'Regulation specialist';
    const share = philosophy === 'Aggressive developer' ? 70 : specialist || philosophy === 'Budget-conscious builder' ? 50 : 60;
    const percent = share - (this.upcomingRegulation.major ? specialist ? 20 : 10 : 0);
    return { engineers: percent, tunnel: percent };
  }

  /** The place that decides a team's tunnel time: from the standings of last season or of 1 July, or else from the cars. */
  tunnelPlace(this: AppComponent, teamName: string): number {
    const last = this.careerSeasonHistory.filter(season => season.year < this.seasonYear).sort((a, b) => b.year - a.year)[0]?.constructorStandings;
    const order = this.workPlan.order.length ? this.workPlan.order
      : last?.length ? [...last].sort((a, b) => b.points - a.points).map(row => row.name)
      : [...this.constructors].sort((a, b) => b.rating - a.rating).map(team => team.name);
    const at = order.indexOf(teamName);
    return at < 0 ? order.length : at + 1;
  }

  /** Tunnel runs with what your head of aerodynamics adds. */
  withAeroHead(this: AppComponent, runs: number): number { return Math.round(runs * tunnelHelp(this.staffEffectiveRating('headOfAero'))); }

  /** What your heads of department add to the work on next year's car. */
  nextCarHelp(this: AppComponent) { return { engineers: nextCarHelp(this.staffEffectiveRating('chiefDesigner')), tunnel: tunnelHelp(this.staffEffectiveRating('headOfAero')) }; }

  /** Tunnel runs your team can still use for this year's car this month. */
  tunnelRunsLeft(this: AppComponent): number {
    return Math.max(0, this.withAeroHead(nextCar.runsThisYear(this.workPlan.now, this.tunnelPlace(this.selectedCareerConstructorName))) - this.workPlan.runsUsed);
  }

  /** You move a slider: the choice starts on the first day of next month. */
  setWorkSplit(this: AppComponent, key: keyof nextCar.WorkSplit, percent: number): void {
    this.workPlan.coming = { ...this.workPlan.coming, [key]: nextCar.sliderStep(percent) };
  }

  /** One day of work on next year's car, for every team. A new month brings new tunnel runs and your new choice. */
  workOnNextCars(this: AppComponent, date: Date): void {
    if (!this.careerStarted) return;
    if (date.getUTCDate() === 1) {
      this.workPlan.now = { ...this.workPlan.coming };
      this.workPlan.runsUsed = 0;
      if (date.getUTCMonth() === 6 && !this.seasonComplete) this.workPlan.order = this.championshipStandings.map(row => row.name);
    }
    const daysInMonth = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
    for (const { name } of this.constructors) {
      this.workPlan.work[name] = (this.workPlan.work[name] ?? 0) + nextCar.dayOfNextCarWork(this.workSplitOf(name), this.tunnelPlace(name), daysInMonth, name === this.selectedCareerConstructorName ? this.nextCarHelp() : undefined);
    }
  }

  /** Builds every team's new car for the season, after the new rules are known. Also resets the cost cap. */
  buildCarsForNewSeason(this: AppComponent, year: number): void {
    this.costCapSpent = 0;
    const rule = this.currentRegulation.year === year && this.currentRegulation.major ? this.currentRegulation : null;
    for (const team of this.constructors) {
      const own = team.name === this.selectedCareerConstructorName;
      const quality = nextCar.newCarQuality(own ? this.ownNewCarSuccess(year) : this.hashRandom(`${this.careerSaveId}|new-car|${year}|${team.name}`)());
      const work = this.workPlan.work[team.name] ?? 0;
      if (own) this.announceNewCar(work, quality);
      let design = carDesign.winterDesign(this.carDesignOf(team.name), this.carWorkOf(team.name), nextCar.nextCarWork(work, rule?.category as CarArea | undefined, quality));
      const engine = this.storylines.engines[team.name];
      if (engine?.from === year) design = carDesign.withNewEngine(design, engine.before, engine.supplier);
      if (rule) {
        const area = rule.category as CarArea;
        const random = this.hashRandom(`${this.careerSaveId}|rule-change|${year}|${carDesign.ruleChangeGroup(team.name, area, this.engineSupplierOf(team.name, year))}`)();
        const specialist = own ? this.recentTechnicalPlanCount('facilities') * 0.08 : this.rivalTeamPhilosophy(team.name) === 'Regulation specialist' ? 0.2 : 0;
        design = carDesign.applyRuleChange(design, area, carDesign.ruleChangeShare(random) * (1 - specialist));
      }
      this.carDesigns[team.name] = design;
    }
    this.movePromisesToNewCar();
    this.carParts = {};
    this.workPlan = { ...this.workPlan, order: [], work: {} };
    if (rule) this.announceRuleChange(rule.category as CarArea);
  }

  /** A promise to a driver counts the parts from the day you made it, so it moves along when the new car starts without parts. */
  movePromisesToNewCar(this: AppComponent, partsOfOldCar = (key: UpgradeKey) => this.carPartCount(key)): void {
    const promises: { developmentPromise?: string; developmentPromiseBaseline?: number; developmentPromiseResolved?: boolean }[] =
      [...Object.values(this.driverContracts), ...this.preContractAgreements];
    for (const promise of promises) {
      const key = promise.developmentPromise as UpgradeKey | 'none' | undefined;
      if (!key || key === 'none' || promise.developmentPromiseResolved) continue;
      promise.developmentPromiseBaseline = (Number(promise.developmentPromiseBaseline) || 0) - partsOfOldCar(key);
    }
  }

  announceRuleChange(this: AppComponent, area: CarArea): void {
    const label = this.packageCategoryLabel(area).toLowerCase();
    const lost = (team: string) => this.carDesignOf(team).lost * carDesign.AREA_WEIGHT[area];
    const own = this.selectedCareerConstructorName;
    const byLoss = this.constructors.map(team => team.name).sort((a, b) => lost(b) - lost(a));
    const rank = byLoss.indexOf(own) + 1;
    this.rivalPaddockNews = [`New ${label} rules: ${byLoss[0]} loses the most (about ${carSeconds(lost(byLoss[0])).toFixed(2)} s a lap), ${byLoss.at(-1)} the least.`, ...this.rivalPaddockNews].slice(0, 12);
    this.addCareerMail('management', 'Technical director', `${this.currentRegulation.title}: our car after the rule change`,
      `The new rules cost us about ${carSeconds(lost(own)).toFixed(2)} s a lap in ${label}, which is number ${rank} of ${byLoss.length} on the list of biggest losses. ${byLoss[0]} is hit hardest and ${byLoss.at(-1)} least. The work we did on this car last year is already in it, and it counted one and a half times in this area. New parts have to do the rest.`);
  }

  /** Tells you what last year's work brought, and whether the car does what was promised. */
  announceNewCar(this: AppComponent, work: number, quality: number): void {
    const promised = nextCar.nextCarSeconds(work), real = promised * quality;
    if (promised < 0.005) return;
    const verdict = quality > 1.15 ? 'The car is better than we expected' : quality < 0.85 ? 'The car is worse than we expected' : 'The car does about what we expected';
    this.addCareerMail('management', 'Technical director', `Our new car for ${this.seasonYear}`,
      `Last year's work on this car promised ${promised.toFixed(2)} s a lap. ${verdict}: it found ${real.toFixed(2)} s. Every team built a new car this winter, so what counts is how much the others found.`);
  }

  /** How well your new car works out, from 0 to 1: partly luck, partly the technical team and wind tunnel. */
  ownNewCarSuccess(this: AppComponent, year: number): number {
    const random = this.hashRandom(`${this.careerSaveId}|new-car|${year}|${this.selectedCareerConstructorName}`)();
    const director = Math.max(0, Math.min(40, this.staffEffectiveRating('technicalDirector') - 55)) / 40;
    return Math.max(0, Math.min(1, random * 0.6 + director * 0.2 + this.facilities.windTunnel / 3 * 0.2));
  }

  /** Decides what a rival spends its development money on this season. Parts reach the car during the year. */
  planRivalSeason(this: AppComponent, teamName: string, profile: RivalTeamProfile, year: number, focus: UpgradeKey, philosophy: string): number {
    const random = this.hashRandom(`${this.careerSaveId}|${teamName}|${year}|season-plan`);
    const appetite = { engine: 0.85 + random() * 0.3, aero: 0.85 + random() * 0.3, chassis: 0.85 + random() * 0.3, reliability: 0.6 + random() * 0.3 };
    appetite[focus] *= 1.3;
    if (philosophy === 'Reliability-first operation') appetite.reliability *= 1.6;
    const careful = philosophy === 'Budget-conscious builder' ? 0.85 : 1;
    // Aggressive teams take more risk with their parts; careful ones take less.
    const [bold, safe] = philosophy === 'Aggressive developer' ? [0.5, 0] : ['Reliability-first operation', 'Budget-conscious builder'].includes(philosophy) ? [0.05, 0.3] : [0.15, 0.15];
    const risk = (): PartRisk => { const roll = random(); return roll < bold ? 'bold' : roll < bold + safe ? 'safe' : 'normal'; };
    const plan = carParts.planParts({
      budget: Math.max(0, profile.budget - 2_000_000) * careful, costCap: carDesign.COST_CAP, appetite, risk, overweight: this.carWeightLeft(teamName),
      monthlyRuns: nextCar.runsThisYear(this.workSplitOf(teamName), this.tunnelPlace(teamName)),
    });
    profile.budget -= plan.cost;
    profile.plan = plan.steps;
    profile.planSize = plan.steps.length;
    this.rivalTeamProfiles[teamName] = profile;
    this.deliverRivalPlan(teamName, 0);
    return plan.cost;
  }

  /** Plans the opening season, in which every team starts with the car it has. */
  planOpeningRivalSeasons(this: AppComponent): void {
    const order = [...this.constructors].sort((a, b) => b.rating - a.rating);
    for (const team of order) {
      if (team.name === this.selectedCareerConstructorName) continue;
      const profile = this.rivalTeamProfiles[team.name];
      profile.budget = carDesign.rivalDevelopmentIncome(order.indexOf(team) + 1);
      this.planRivalSeason(team.name, profile, this.seasonYear, profile.focus, this.rivalTeamPhilosophy(team.name));
    }
  }

  /** Fits the planned work that is ready after a number of races. Returns what was new on the car. */
  deliverRivalPlan(this: AppComponent, teamName: string, completedRaces: number): DevelopmentStep[] {
    const profile = this.rivalTeamProfiles[teamName];
    if (!profile?.plan?.length) return [];
    const done = profile.planSize - profile.plan.length;
    const planned = (races: number) => carDesign.stepsDelivered(profile.planSize, races, this.seasonRaceCount, nextCar.rivalPace(this.workSplitOf(teamName).engineers));
    const steps: DevelopmentStep[] = [];
    for (const step of profile.plan) {
      const index = done + steps.length;
      // A part can fail its test, and then it comes later.
      const failed = this.hashRandom(`${this.careerSaveId}|${teamName}|${this.seasonYear}|part-test|${index}`)() < RIVAL_FAILURE_CHANCE * carParts.PART_RISKS[step.risk].fail - feedbackHelp(this.teamFeedback(teamName));
      if (planned(failed ? completedRaces - RIVAL_DELAY_RACES : completedRaces) <= index) break;
      steps.push(step);
    }
    profile.plan = profile.plan.slice(steps.length);
    steps.forEach((step, index) => {
      const parts = this.carPartsOf(teamName), promise = carParts.partPromise(step, parts, this.carWeightLeft(teamName));
      const quality = 0.9 + this.hashRandom(`${this.careerSaveId}|${teamName}|${this.seasonYear}|part-quality|${done + index}`)() * 0.2;
      this.carParts[teamName] = [...parts, { part: step.part, seconds: Math.round(promise.seconds * quality * 10_000) / 10_000, reliability: Math.round(promise.reliability * quality * 10) / 10, kg: promise.kg }];
    });
    return steps;
  }

  /** After a race, rivals bring the next part of their plan. The paddock news lists who brought what. */
  deliverRivalUpgrades(this: AppComponent, completedRaces: number): void {
    const delivered: string[] = [];
    for (const team of this.constructors) {
      if (team.name === this.selectedCareerConstructorName) continue;
      const steps = this.deliverRivalPlan(team.name, completedRaces);
      if (!steps.length) continue;
      const names = steps.map(step => carParts.partInfo(step.part).news);
      delivered.push(`${team.name} brings ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ` : ''}${names[names.length - 1]}`);
    }
    if (delivered.length) this.rivalPaddockNews = [`For the next race ${delivered.join('. ')}.`, ...this.rivalPaddockNews].slice(0, 12);
  }

  /** The team the player leaves becomes a rival. Designs and parts belong to the teams, so every car stays as it is. */
  swapManagedCar(this: AppComponent, previousTeam: string, newTeam: string): void {
    if (previousTeam && previousTeam !== newTeam) this.rivalTeamProfiles[previousTeam] = this.defaultRivalProfile(previousTeam, this.seasonYear);
  }

  /** Whether a year brings a major rule change, and to which area. Two changes in a row never hit the same area. */
  majorRuleChange(this: AppComponent, year: number): CarArea | null {
    let change: number = this.startSeason, area: CarArea | null = null;
    while (change < year) {
      const random = this.hashRandom(`${this.careerSaveId}|major-rules|${change}`);
      change += carDesign.yearsToNextMajorChange(random());
      const options = carDesign.CAR_AREAS.filter(item => item !== area);
      area = options[Math.floor(random() * options.length)];
    }
    return change === year ? area : null;
  }

  /** At the end of a season the owners take most of the cash above the limit they set. */
  payOwnersProfitShare(this: AppComponent): void {
    const share = carDesign.ownersProfitShare(this.careerBudget);
    if (share <= 0) return;
    this.recordFinance(`${this.seasonYear} profit paid to the owners`, share, 'expense');
    this.boardConfidence = Math.min(100, this.boardConfidence + 2);
    this.addCareerMail('management', 'Office of the Owner', `${this.seasonYear} profit share`,
      `The team made good money this year. The owners leave €${(carDesign.OWNER_CASH_LIMIT / 1_000_000).toFixed(0)}m in the account and take most of what is above it: €${(share / 1_000_000).toFixed(1)}m. Money you want to use for the team is best invested before the season ends.`);
  }

  /** The car-rating points of this season's parts. */
  get seasonCarGain(): number { const self = this as unknown as AppComponent; return self.effectiveConstructorRating - carDesign.carRating(self.carDesignOf(self.selectedCareerConstructorName)); }
}
