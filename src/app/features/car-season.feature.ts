import type { RivalTeamProfile, UpgradeKey } from '../app.models';
import type { AppComponent } from '../app.component';
import * as carDesign from '../domain/car-design';
import type { CarArea, CarDesign, CarLevels } from '../domain/car-design';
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

  carLevelsOf(this: AppComponent, teamName: string): CarLevels {
    if (teamName === this.selectedCareerConstructorName) return this.careerUpgrades;
    const profile = this.rivalTeamProfiles[teamName] ?? this.defaultRivalProfile(teamName, this.seasonYear);
    return { engine: profile.engine, aero: profile.aero, chassis: profile.chassis, reliability: profile.reliability };
  }

  /** One area's strength on the car-rating scale, for the car screens. */
  carAreaStrength(this: AppComponent, teamName: string, area: CarArea): number {
    const own = teamName === this.selectedCareerConstructorName;
    return Math.round(Math.max(35, Math.min(99, carDesign.areaStrength(this.carDesignOf(teamName), this.carLevelsOf(teamName), area, own ? this.regulationEfficiency(area) : 1))));
  }

  /** The area in which a team is strongest and weakest compared with its own car. */
  carStrengthSummary(this: AppComponent, teamName: string): string {
    const areas = [...carDesign.CAR_AREAS].sort((a, b) => this.carAreaStrength(teamName, b) - this.carAreaStrength(teamName, a));
    return `Best: ${this.packageCategoryLabel(areas[0]).toLowerCase()} · weakest: ${this.packageCategoryLabel(areas[2]).toLowerCase()}`;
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

  /** Builds every team's new car for the season, after the new rules are known. Also resets the cost cap. */
  buildCarsForNewSeason(this: AppComponent, year: number): void {
    this.costCapSpent = 0;
    const rule = this.currentRegulation.year === year && this.currentRegulation.major ? this.currentRegulation : null;
    for (const team of this.constructors) {
      const own = team.name === this.selectedCareerConstructorName;
      const levels = this.carLevelsOf(team.name);
      const extra = this.rivalCarDevelopment[team.name] ?? 0;
      const packages = own ? this.installedPackagePoints() : { engine: extra / 3, aero: extra / 3, chassis: extra / 3 };
      let car = carDesign.winterCar(this.carDesignOf(team.name), levels, packages);
      const engine = this.storylines.engines[team.name];
      if (engine?.from === year) car = { ...car, design: carDesign.withNewEngine(car.design, engine.before, engine.supplier) };
      if (rule) {
        const area = rule.category as CarArea;
        const random = this.hashRandom(`${this.careerSaveId}|rule-change|${year}|${carDesign.ruleChangeGroup(team.name, area, this.engineSupplierOf(team.name, year))}`)();
        const specialist = own ? this.recentTechnicalPlanCount('facilities') * 0.08 : this.rivalTeamPhilosophy(team.name) === 'Regulation specialist' ? 0.2 : 0;
        car = carDesign.applyRuleChange(car.design, car.levels, area, carDesign.ruleChangeShare(random) * (1 - specialist));
      }
      this.carDesigns[team.name] = car.design;
      if (own) this.takeNewCarLevels(levels, car.levels);
      else {
        const profile = this.rivalTeamProfiles[team.name] ?? this.defaultRivalProfile(team.name, year);
        this.rivalTeamProfiles[team.name] = { ...profile, ...car.levels };
        this.rivalCarDevelopment[team.name] = 0;
      }
    }
    if (rule) this.announceRuleChange(rule.category as CarArea);
  }

  /** Car-rating points of the player's installed packages per area. Power-unit durability work helps the engine. */
  installedPackagePoints(this: AppComponent): Record<CarArea, number> {
    const points = { engine: 0, aero: 0, chassis: 0 };
    for (const key of Object.keys(this.careerPackages) as UpgradeKey[]) {
      const lapGain = (this.selectedDevelopmentPackage(key)?.lapGain ?? 0) * (this.careerPackageQuality[key] ?? 1) * this.regulationEfficiency(key);
      points[key === 'reliability' ? 'engine' : key] += carDesign.packagePoints(lapGain);
    }
    return points;
  }

  /** Puts the player's new levels in place. Packages are now part of the car, and driver promises move along. */
  takeNewCarLevels(this: AppComponent, before: CarLevels, after: CarLevels): void {
    this.careerUpgrades = after;
    this.careerPackages = { engine: '', aero: '', chassis: '', reliability: '' };
    this.careerPackageQuality = { engine: 1, aero: 1, chassis: 1, reliability: 1 };
    // A promise to develop an area counts from the level the new car starts with.
    const promises: { developmentPromise?: string; developmentPromiseBaseline?: number; developmentPromiseResolved?: boolean }[] =
      [...Object.values(this.driverContracts), ...this.preContractAgreements];
    for (const promise of promises) {
      const key = promise.developmentPromise as keyof CarLevels | 'none' | undefined;
      if (!key || key === 'none' || promise.developmentPromiseResolved) continue;
      promise.developmentPromiseBaseline = (Number(promise.developmentPromiseBaseline) || 0) - (before[key] - after[key]);
    }
  }

  announceRuleChange(this: AppComponent, area: CarArea): void {
    const label = this.packageCategoryLabel(area).toLowerCase();
    const lost = (team: string) => this.carDesignOf(team).lost * carDesign.AREA_WEIGHT[area];
    const own = this.selectedCareerConstructorName;
    const byLoss = this.constructors.map(team => team.name).sort((a, b) => lost(b) - lost(a));
    const rank = byLoss.indexOf(own) + 1;
    this.rivalPaddockNews = [`New ${label} rules: ${byLoss[0]} loses the most (about ${lost(byLoss[0]).toFixed(1)} rating points), ${byLoss.at(-1)} the least.`, ...this.rivalPaddockNews].slice(0, 12);
    this.addCareerMail('management', 'Technical director', `${this.currentRegulation.title}: our car after the rule change`,
      `The new rules cost us about ${lost(own).toFixed(1)} car-rating points in ${label}, which is number ${rank} of ${byLoss.length} on the list of biggest losses. ${byLoss[0]} is hit hardest and ${byLoss.at(-1)} least. A rebuild costs €${(this.regulationAdaptationCost / 1_000_000).toFixed(1)}m and wins back between 10% and 95% of that. It counts towards the €${(this.costCap / 1_000_000).toFixed(0)}m cost cap, so it leaves less for the rest of the car.`);
  }

  /** How well the player's rebuild works out, from 0 to 1: partly luck, partly the technical team and wind tunnel. */
  ownRebuildSuccess(this: AppComponent): number {
    const random = this.hashRandom(`${this.careerSaveId}|rebuild|${this.currentRegulation.year}|${this.selectedCareerConstructorName}`)();
    const director = Math.max(0, Math.min(40, this.staffEffectiveRating('technicalDirector') - 55)) / 40;
    return Math.max(0, Math.min(1, random * 0.6 + director * 0.2 + this.facilities.windTunnel / 3 * 0.2));
  }

  /** Decides what a rival spends its development money on this season. Upgrades reach the car during the year. */
  planRivalSeason(this: AppComponent, teamName: string, profile: RivalTeamProfile, year: number, focus: UpgradeKey, philosophy: string): number {
    const random = this.hashRandom(`${this.careerSaveId}|${teamName}|${year}|season-plan`);
    const appetite = { engine: 0.85 + random() * 0.3, aero: 0.85 + random() * 0.3, chassis: 0.85 + random() * 0.3, reliability: 0.6 + random() * 0.3 };
    appetite[focus] *= 1.3;
    if (philosophy === 'Reliability-first operation') appetite.reliability *= 1.6;
    const rule = this.currentRegulation.year === year && this.currentRegulation.major ? this.currentRegulation : null;
    const careful = philosophy === 'Budget-conscious builder' ? 0.85 : 1;
    const plan = carDesign.planDevelopment({
      levels: this.carLevelsOf(teamName), budget: Math.max(0, profile.budget - 2_000_000) * careful, appetite,
      rebuildCost: rule ? carDesign.rebuildCost(teamName, rule.category as CarArea, this.engineSupplierOf(teamName, year)) : undefined,
      delayRebuild: random() < (philosophy === 'Aggressive developer' ? 0.5 : philosophy === 'Regulation specialist' ? 0 : 0.2),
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
  deliverRivalPlan(this: AppComponent, teamName: string, completedRaces: number): carDesign.DevelopmentStep[] {
    const profile = this.rivalTeamProfiles[teamName];
    if (!profile?.plan?.length) return [];
    const done = profile.planSize - profile.plan.length;
    const planned = (races: number) => carDesign.stepsDelivered(profile.planSize, races, this.seasonRaceCount);
    const steps: carDesign.DevelopmentStep[] = [];
    for (const step of profile.plan) {
      const index = done + steps.length;
      // A redesign for new rules is winter work. Other parts can fail their test, and then they come later.
      const failed = this.hashRandom(`${this.careerSaveId}|${teamName}|${this.seasonYear}|part-test|${index}`)() < RIVAL_FAILURE_CHANCE - feedbackHelp(this.teamFeedback(teamName));
      if (!(step === 'rebuild' && index === 0) && planned(failed ? completedRaces - RIVAL_DELAY_RACES : completedRaces) <= index) break;
      steps.push(step);
    }
    profile.plan = profile.plan.slice(steps.length);
    for (const step of steps) {
      if (step === 'rebuild') {
        const success = this.hashRandom(`${this.careerSaveId}|rebuild|${this.currentRegulation.year}|${teamName}`)();
        this.carDesigns[teamName] = carDesign.rebuiltDesign(this.carDesignOf(teamName), this.currentRegulation.category as CarArea, success);
        profile.adaptedYear = this.currentRegulation.year;
      } else if (step === 'package') {
        this.rivalCarDevelopment[teamName] = Math.min(8, Math.round(((this.rivalCarDevelopment[teamName] ?? 0) + carDesign.RIVAL_PACKAGE.points) * 100) / 100);
      } else profile[step] = Math.min(carDesign.MAX_LEVEL, profile[step] + 1);
    }
    return steps;
  }

  /** After a race, rivals bring the next part of their plan. The paddock news lists who brought what. */
  deliverRivalUpgrades(this: AppComponent, completedRaces: number): void {
    const delivered: string[] = [];
    for (const team of this.constructors) {
      if (team.name === this.selectedCareerConstructorName) continue;
      const steps = this.deliverRivalPlan(team.name, completedRaces);
      if (!steps.length) continue;
      const names = [...new Set(steps)].map(step => step === 'package' ? 'a new package' : step === 'rebuild' ? 'its redesign for the new rules' : this.packageCategoryLabel(step).toLowerCase());
      delivered.push(`${team.name} (${names.join(', ')})`);
    }
    if (delivered.length) this.rivalPaddockNews = [`Upgrades for the next race: ${delivered.join('; ')}.`, ...this.rivalPaddockNews].slice(0, 12);
  }

  /** The car of the team the player leaves becomes a rival car, and the new team's car becomes the player's. */
  swapManagedCar(this: AppComponent, previousTeam: string, newTeam: string): void {
    const target = this.rivalTeamProfiles[newTeam] ?? this.defaultRivalProfile(newTeam, this.seasonYear);
    const extra = (points: Partial<Record<CarArea, number>>, team: string) => {
      const design = { ...this.carDesignOf(team) };
      for (const area of carDesign.CAR_AREAS) design[area] += (points[area] ?? 0) / carDesign.AREA_WEIGHT[area];
      this.carDesigns[team] = design;
    };
    if (previousTeam && previousTeam !== newTeam) {
      extra(this.installedPackagePoints(), previousTeam);
      this.rivalTeamProfiles[previousTeam] = { ...this.defaultRivalProfile(previousTeam, this.seasonYear), ...this.careerUpgrades };
    }
    const points = (this.rivalCarDevelopment[newTeam] ?? 0) / 3;
    extra({ engine: points, aero: points, chassis: points }, newTeam);
    this.rivalCarDevelopment[newTeam] = 0;
    this.careerUpgrades = { engine: target.engine, aero: target.aero, chassis: target.chassis, reliability: target.reliability };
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

  /** The car-rating points of this season's upgrades and packages. */
  get seasonCarGain(): number { const self = this as unknown as AppComponent; return self.effectiveConstructorRating - carDesign.carRating(self.carDesignOf(self.selectedCareerConstructorName), carDesign.noLevels()); }
}
