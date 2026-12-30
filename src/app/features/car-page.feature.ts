import { weightStep } from '../domain/buildings';
import { areaNames, bigChangeName, ruleAreas } from '../domain/rule-calendar';
import type { AppComponent } from '../app.component';
import type { DevelopmentProject, DevelopmentReport, FantasyAsset } from '../app.models';
import * as carDesign from '../domain/car-design';
import type { CarArea } from '../domain/car-design';
import * as carParts from '../domain/car-parts';
import type { PartChoice, PartKey, PartRisk } from '../domain/car-parts';
import { carSeconds, signedSeconds } from '../domain/car-seconds';
import * as nextCar from '../domain/next-car';
import { weeksUntilFitted } from '../domain/part-development';
import { placeWord } from '../domain/draft-season';
import * as allocation from '../domain/power-unit-allocation';
import { stable } from './dock.feature';

/** Seconds a lap. `toYou` and `areas` compare with your car: a minus is faster than you. */
export type CarGridRow = { name: string; color: string; own: boolean; place: number; toBest: number; toYou: number; areas: Record<CarArea, number>; working: string };
export type CarTrack = { width: number; height: number; cars: { name: string; color: string; own: boolean; x: number; lane: number }[]; ticks: { x: number; label: string }[] };

/** One of the ten parts on the development page. `problem` says why it cannot start now. */
export type PartCard = { key: PartKey; name: string; line: string; busy: boolean; gain: string; nextTrack: string; price: string; runs: string; problem: string };
/** The Rules page. `big` is the next big change, if one is known. `progress` is how far this season is, in percent. */
export type RulesView = {
  years: { year: number; pill: string; tone: 'good' | 'warn' | 'accent' | ''; title: string; text: string; note: string; adapt: boolean }[];
  big: { year: number; before: number; areas: string; losses: { label: string; text: string; seconds: number; width: number }[] } | null;
  progress: number; carYear: number; split: string;
};
/** The sliders for this year's and next year's car. `month` is the month in which the choice starts. */
export type WorkView = {
  month: string; split: nextCar.WorkSplit; runs: number; runsThis: number; runsNext: number; thisMonth: string;
  year: number; found: string; forecast: string; forecastSeconds: number; tunnelNote: string;
};
export type PartRiskCard = { key: PartRisk; label: string; about: string; gain: string; fails: number; price: string };
export type PartChoiceView = {
  group: number; name: string; about: string; canBeReliable: boolean; risks: PartRiskCard[]; ready: string;
  tracks: { name: string; gain: string; width: number }[]; capAfter: string; budgetAfter: string; problem: string;
};

/** The part that helps most in corners gives this share of its gain at the most twisted circuit. */
const BEST_TRACK = 1.32;
const AREA_LABEL: Record<CarArea, string> = { engine: 'Power unit', aero: 'Aero', chassis: 'Chassis' };

/** Helpers for the Car page: plain labels, the team colour and every car in seconds a lap. */
export class CarPageFeature {
  /** The team's colour, used to paint the car. */
  carColor(this: AppComponent): string {
    return this.selectedCareerConstructor?.color || '#e5303b';
  }

  signedSeconds(this: AppComponent, seconds: number): string { return signedSeconds(seconds); }

  /** Every team's car in seconds a lap, the fastest first. */
  carGrid(this: AppComponent): CarGridRow[] {
    return stable(this, 'car-grid', this.buildCarGrid());
  }

  buildCarGrid(this: AppComponent): CarGridRow[] {
    const own = this.selectedCareerConstructorName;
    const cars = [{ name: own, color: this.carColor(), rating: this.effectiveConstructorRating }, ...this.rivalPaddockCards]
      .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name));
    const toBest = (rating: number) => carSeconds(cars[0].rating - rating);
    const mine = this.carAreaPoints(own, this.effectiveConstructorRating), yourGap = toBest(this.effectiveConstructorRating);
    return cars.map((car, index) => {
      const areas = this.carAreaPoints(car.name, car.rating);
      return {
        name: car.name, color: car.color, own: car.name === own, place: index + 1, toBest: toBest(car.rating),
        toYou: Math.round((toBest(car.rating) - yourGap) * 100) / 100 + 0,
        areas: { engine: carSeconds(mine.engine - areas.engine), aero: carSeconds(mine.aero - areas.aero), chassis: carSeconds(mine.chassis - areas.chassis) },
        working: car.name === own ? this.ownCarWork() : this.rivalCarWork(car.name),
      };
    });
  }

  /** The part of a car rating that comes from each area. Together they are the whole rating. */
  carAreaPoints(this: AppComponent, team: string, rating: number): Record<CarArea, number> {
    const own = team === this.selectedCareerConstructorName;
    const points = { engine: 0, aero: 0, chassis: 0 };
    for (const area of carDesign.CAR_AREAS) points[area] = carDesign.AREA_WEIGHT[area] * carDesign.areaStrength(this.carDesignOf(team), this.carWorkOf(team), area, own ? this.regulationEfficiency(area) : 1);
    // What a small rule change does to a rival is known for the whole car only, so it is split evenly.
    const rest = (rating - points.engine - points.aero - points.chassis) / 3;
    for (const area of carDesign.CAR_AREAS) points[area] += rest;
    return points;
  }

  ownCarWork(this: AppComponent): string {
    return this.developmentProjects.map(project => this.projectName(project)).join(', ') || 'Nothing';
  }

  rivalCarWork(this: AppComponent, team: string): string {
    const rival = this.rivalPaddockCards.find(item => item.name === team);
    if (!rival) return '';
    return `${this.sentence(this.packageCategoryLabel(rival.focus).toLowerCase())}${rival.regulationStatus === 'Adapted' ? '' : ', and the new rules'}`;
  }

  /** The car yours is measured against: the best one, or the next best when yours is the best. */
  carBenchmark(this: AppComponent): CarGridRow | undefined {
    const grid = this.carGrid();
    return grid[0].own ? grid[1] : grid[0];
  }

  /** What each area of your car loses to the benchmark. A minus means yours is faster there. */
  carAreaLosses(this: AppComponent): { key: CarArea; label: string; seconds: number; text: string; tone: 'good' | 'warn' | '' }[] {
    const other = this.carBenchmark();
    const areas = carDesign.CAR_AREAS.map(key => ({ key, label: AREA_LABEL[key], seconds: other ? 0 - other.areas[key] + 0 : 0 }));
    const sizes = areas.map(area => area.seconds), best = Math.min(...sizes), worst = Math.max(...sizes);
    return stable(this, 'car-area-losses', areas.map(area => ({ ...area, text: signedSeconds(area.seconds), tone: (best === worst ? '' : area.seconds === best ? 'good' : area.seconds === worst ? 'warn' : '') as 'good' | 'warn' | '' })));
  }

  /** "0.07 s a lap behind Audi, 1.26 s behind Mercedes." */
  carSpeedSentence(this: AppComponent): string {
    const grid = this.carGrid(), at = grid.findIndex(row => row.own), you = grid[at], best = grid[0];
    const next = grid[at === 0 ? 1 : at - 1];
    if (!next) return '';
    const gap = Math.abs(next.toYou);
    const first = gap === 0 ? `As fast as ${next.name}` : `${gap.toFixed(2)} s a lap ${at === 0 ? 'ahead of' : 'behind'} ${next.name}`;
    return at > 1 && you.toBest > gap ? `${first}, ${you.toBest.toFixed(2)} s behind ${best.name}.` : `${first}.`;
  }

  /** Your car in a few words for the headers: the gap to the best car. */
  carGapNote(this: AppComponent): { value: string; note: string; tone: 'good' | 'warn' | 'accent' } {
    const grid = this.carGrid(), you = grid.find(row => row.own)!;
    if (grid[0].own) return { value: 'Fastest', note: this.carSpeedSentence().replace(/\.$/, ''), tone: 'good' };
    return { value: signedSeconds(you.toBest), note: `a lap to ${grid[0].name}`, tone: you.toBest < 0.4 ? 'good' : you.toBest < 1 ? 'warn' : 'accent' };
  }

  /** The headline of the Car and Rivals pages. */
  carHeadline(this: AppComponent): { title: string; sub: string } {
    const grid = this.carGrid(), at = grid.findIndex(row => row.own);
    if (this.carViewTab === 'rivals') {
      const ahead = grid[at - 1], behind = grid[at + 1];
      const says = (row: CarGridRow | undefined) => !row ? '' : row.toYou === 0 ? `${row.name} is as fast as you.` : `${row.name} is ${Math.abs(row.toYou).toFixed(2)} s ${row.toYou < 0 ? 'faster' : 'slower'}.`;
      return { title: ahead ? `Chase ${ahead.name}` : 'Stay in front', sub: [says(ahead), says(behind)].filter(Boolean).join(' ').replace(/ s (faster|slower)/, ' s a lap $1') };
    }
    if (this.carViewTab === 'development') {
      const total = this.partsThisSeason().seconds, first = this.nextPart();
      const due = first ? `The next one is due around ${this.partDueDate(first)}.` : 'Nothing is being made now.';
      return total < 0 ? { title: `${(-total).toFixed(2)} s faster`, sub: `That is what your new parts bring a lap so far. ${due}` } : { title: 'New parts', sub: first ? due.replace('The next one', 'The first one') : 'Pick your first part of the season.' };
    }
    const next = [...this.developmentProjects].sort((a, b) => this.developmentDaysRemaining(a) - this.developmentDaysRemaining(b))[0];
    const part = next ? ` ${this.projectName(next)} arrives around ${this.developmentDueDate(next)}.` : '';
    return { title: at === 0 ? 'The fastest.' : `${placeWord(at + 1)} fastest.`, sub: this.carSpeedSentence() + part };
  }

  /** All cars on one track, further to the right when faster. Cars that are close get their own lane. */
  carTrack(this: AppComponent): CarTrack {
    const grid = this.carGrid(), width = 1330, edge = 70, room = 112;
    const range = Math.max(0.6, grid[grid.length - 1].toBest), at = (seconds: number) => Math.round(width - edge - seconds / range * (width - edge * 2));
    const lanes = [Infinity, Infinity, Infinity];
    const cars = grid.map(row => {
      const x = at(row.toBest);
      let lane = lanes.indexOf(Math.max(...lanes));
      if (lanes[lane] - x < room) lane = lanes.push(Infinity) - 1;
      lanes[lane] = x;
      return { name: row.name, color: row.color, own: row.own, x, lane };
    });
    const ticks: { x: number; label: string }[] = [];
    for (let tenths = 0; tenths / 10 <= range + 0.001; tenths += 3) ticks.push({ x: at(tenths / 10), label: tenths ? `+${(tenths / 10).toFixed(1)} s` : 'Best' });
    return stable(this, 'car-track', { width, height: lanes.length * 76 + 8, cars, ticks });
  }

  /** The part that is on the car first. */
  nextPart(this: AppComponent): DevelopmentProject | undefined { return [...this.developmentProjects].sort((a, b) => this.developmentDaysRemaining(a) - this.developmentDaysRemaining(b))[0]; }
  partDueDate(this: AppComponent, project: DevelopmentProject): string { return this.developmentDueDate(project).replace(/ \d{4}$/, ''); }

  partGain(this: AppComponent, promise: { seconds: number; reliability: number }): string {
    return promise.reliability ? `+${promise.reliability.toFixed(1).replace('.0', '')} reliability` : signedSeconds(-promise.seconds);
  }

  /** Everything on the two cards about dividing the work. */
  workView(this: AppComponent): WorkView {
    const own = this.selectedCareerConstructorName, place = this.tunnelPlace(own), { now, coming } = this.workPlan, date = new Date(`${this.careerCalendarDateIso}T12:00:00Z`);
    const monthName = (value: Date) => value.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
    const year = date.getUTCFullYear(), month = date.getUTCMonth(), work = this.workPlan.work[own] ?? 0;
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate(), daysLeft = daysInMonth - date.getUTCDate(), help = this.nextCarHelp();
    // The year of a season ends in December; a winter day in January already belongs to the last weeks.
    const fullMonths = year > this.seasonYear ? 0 : 11 - month;
    const expected = nextCar.nextCarSeconds(work + daysLeft * nextCar.dayOfNextCarWork(now, place, daysInMonth, help) + fullMonths * nextCar.dayOfNextCarWork(coming, place, 1, help));
    const runs = this.ownTunnelRuns(nextCar.tunnelRuns(place)), runsThis = this.ownTunnelRuns(nextCar.runsThisYear(coming, place));
    const until = month < 6 && !this.seasonComplete && year === this.seasonYear ? 'until 1 July' : 'until the new season';
    return stable(this, 'work-view', {
      month: monthName(new Date(Date.UTC(year, month + 1, 1))), split: { ...coming }, runs, runsThis, runsNext: runs - runsThis,
      thisMonth: `${monthName(date)}: ${now.engineers}% of the engineers on this year's car, and ${this.tunnelRunsLeft()} tunnel runs left for it.`,
      year: this.seasonYear + 1, found: signedSeconds(-nextCar.nextCarSeconds(work)), forecast: signedSeconds(-expected), forecastSeconds: expected,
      tunnelNote: `You count as P${place}, so you get ${nextCar.tunnelPercent(place)}% of the normal tunnel time ${until}.${help.tunnel > 1 ? ` Your head of aerodynamics gets ${Math.round((help.tunnel - 1) * 100)}% more runs out of it.` : ''}`,
    });
  }

  /** The next big change that is known: this year's does not count any more. */
  nextBigChange(this: AppComponent) { return this.regulationCycleForecast.slice(1).find(rule => rule.major); }

  rulesHeadline(this: AppComponent): { title: string; sub: string } {
    const big = this.nextBigChange();
    if (!big) return { title: this.currentRegulation.major ? 'A new car for everyone' : 'No big change soon', sub: 'You always hear about a big change at least a year ahead.' };
    const areas = ruleAreas(big);
    return { title: `${bigChangeName(big.title)} in ${big.year}`, sub: `${areaNames(areas)} ${areas.length > 2 ? 'all change' : areas.length > 1 ? 'both change' : 'changes'} at once. Every team starts with a new car.`.replace('changes at once', 'changes') };
  }

  rulesView(this: AppComponent): RulesView {
    const own = this.selectedCareerConstructorName, supplier = this.engineSupplierOf(own, this.seasonYear), design = this.carDesignOf(own), big = this.nextBigChange(), plan = this.workView();
    const text = { engine: carDesign.buysItsEngine(own, supplier) ? `${supplier} builds your engine, so their new engine is yours.` : 'You build your own engine, so the new one is your work.', aero: 'New wings and floor. Old aero parts stop working.', chassis: 'New sizes and weights. Old chassis parts stop working.' };
    // Nobody knows the share before the winter, so the page shows the middle.
    const losses = big ? ruleAreas(big).map(area => ({ label: areaNames([area]), text: text[area], seconds: carSeconds(carDesign.ruleChangeLoss(design, area, carDesign.ruleChangeShare(0.5))) })) : [];
    const widest = Math.max(0.5, ...losses.map(row => row.seconds));
    return stable(this, 'rules-view', {
      years: this.regulationCycleForecast.map((rule, index) => {
        const now = index === 0, quiet = !rule.major && rule.efficiency >= 1, adapted = now && this.currentRegulation.adapted;
        const note = now ? adapted ? 'Your car is adapted' : 'Not adapted yet' : rule.major ? areaNames(ruleAreas(rule)) : quiet ? 'Nothing to adapt' : `About ${this.shortMoney(rule.adaptationCost)} to adapt`;
        const tone = now ? adapted ? 'good' as const : 'warn' as const : rule.major ? 'accent' as const : index === 1 && !quiet ? 'warn' as const : '' as const;
        return { year: rule.year, pill: now ? 'Now' : rule.major ? 'Big change' : index === 1 ? 'Announced' : 'Forecast', tone, title: rule.title, text: rule.description, note, adapt: now && !adapted };
      }),
      big: big ? { year: big.year, before: big.year - 1, areas: ruleAreas(big).length > 2 ? 'all three areas' : areaNames(ruleAreas(big)).toLowerCase(), losses: losses.map(row => ({ ...row, width: Math.round(row.seconds / widest * 100) })) } : null,
      progress: Math.round(Math.min(1, this.completedRaces.length / Math.max(1, this.seasonRaceCount)) * 25),
      carYear: this.seasonYear + 1, split: `${100 - plan.split.engineers}% of the engineers and ${plan.runsNext} tunnel runs`,
    });
  }

  /** "Engine, aero and chassis", for the big change that comes next year. */
  newRulesNextYear(this: AppComponent): string { return areaNames(ruleAreas(this.upcomingRegulation)); }

  /** The ten parts, with what each would bring if you started it now. */
  partCards(this: AppComponent): PartCard[] {
    const own = this.selectedCareerConstructorName, fitted = this.carPartsOf(own), kg = this.carWeightLeft(own), circuit = this.nextCircuitProfile;
    return stable(this, 'part-cards', carParts.CAR_PARTS.map(part => {
      const choice: PartChoice = { part: part.key, risk: 'normal', forReliability: false }, { seconds } = this.partPromise(choice);
      const busy = this.developmentProjects.some(project => project.part === part.key), number = this.sentence(placeWord(fitted.filter(item => item.part === part.key).length + 1));
      return {
        key: part.key, name: part.name, busy, gain: signedSeconds(-seconds), nextTrack: signedSeconds(-seconds * carParts.trackFactor(part.place, circuit)), price: this.shortMoney(part.cost), runs: part.runs ? `${part.runs} runs` : 'No runs',
        line: busy ? 'Being made' : part.key === 'weight' ? `${number} this season, ${kg} kg left` : `${number} this season`, problem: this.partProblem(choice),
      };
    }));
  }

  /** Everything in the window where you choose the risk of a new part. */
  partChoiceView(this: AppComponent, choice: PartChoice): PartChoiceView {
    const info = carParts.partInfo(choice.part), price = carParts.partPrice(choice);
    const weeks = weeksUntilFitted([...this.developmentProjects.filter(item => !item.onlyOne), { id: 'new', progress: 0, stages: this.partPlan(choice) }], this.factoryPlaces())['new'];
    const ready = new Date(Date.parse(this.careerCalendarDateIso) + weeks * 7 * 86_400_000).toISOString().slice(0, 10), { seconds } = this.partPromise(choice);
    const tracks = this.calendar.flatMap((race, index) => index >= this.completedRaces.length && (this.calendarDateIsoForRound(index + 1) ?? '') >= ready ? [this.circuitProfileForRace(race)] : []).slice(0, 4).map(circuit => {
      const factor = carParts.trackFactor(info.place, circuit);
      return { name: circuit.shortName, gain: signedSeconds(-seconds * factor), width: Math.round(factor / BEST_TRACK * 100) };
    });
    return stable(this, 'part-choice', {
      group: this.developmentProjects.length + 1, name: info.name, about: info.key === 'weight' ? `${weightStep(this.facilities.factory) === 3 ? 'Three' : 'Two'} kilos a step, down to the minimum weight.` : info.about, canBeReliable: !!info.canBeReliable, tracks: seconds ? tracks : [],
      risks: (Object.keys(carParts.PART_RISKS) as PartRisk[]).map(key => {
        const option = { ...choice, risk: key }, { label, about } = carParts.PART_RISKS[key];
        return { key, label, about, gain: this.partGain(this.partPromise(option)), fails: this.partFailurePercent({ part: choice.part, risk: key, tested: false, failedTests: 0 }), price: this.shortMoney(carParts.partPrice(option)) };
      }),
      ready: tracks.length ? `Ready in about ${weeks} weeks. A failed test costs two weeks more.` : `Ready in about ${weeks} weeks, after the last race. Part of it helps next year's car.`,
      capAfter: this.shortMoney(Math.max(0, this.costCapLeft - price)), budgetAfter: this.shortMoney(Math.max(0, this.careerBudget - price)), problem: this.partProblem(choice),
    });
  }

  /** What a fitted part brings, as far as it was written down when it went on the car. */
  partEffect(this: AppComponent, report: DevelopmentReport): string {
    if (report.category === 'reliability') {
      const change = Math.round((report.reliability ?? (report.afterStat ?? 0) - (report.beforeStat ?? 0)) * 10) / 10;
      return `${change < 0 ? '−' : '+'}${Math.abs(change)} reliability`;
    }
    return report.seconds === undefined ? '–' : signedSeconds(report.seconds);
  }

  /** One sentence about a fitted part, for the news and the calendar. */
  partNews(this: AppComponent, report: DevelopmentReport): string {
    const effect = this.partEffect(report);
    return effect === '–' ? '' : report.category === 'reliability' ? `It brings ${effect}. ` : `It brings ${effect} a lap. `;
  }

  carGapToYou(this: AppComponent, team: string): string {
    const gap = this.carGrid().find(row => row.name === team)?.toYou ?? 0;
    return gap === 0 ? 'as fast as yours' : `${Math.abs(gap).toFixed(2)} s a lap ${gap < 0 ? 'faster' : 'slower'} than yours`;
  }

  /** The parts fitted this season and what they bring together. */
  partsThisSeason(this: AppComponent): { reports: DevelopmentReport[]; total: string; seconds: number } {
    const reports = this.developmentReports.filter(report => report.year === this.seasonYear);
    const total = reports.reduce((sum, report) => sum + (report.seconds ?? 0), 0);
    return stable(this, 'parts-this-season', { reports, seconds: Math.round(total * 100) / 100, total: total ? `${signedSeconds(total)} a lap` : '' });
  }

  /** Your upgrades next to what the rivals have on their cars on average. */
  upgradeComparison(this: AppComponent): { title: string; text: string } {
    const rivals = this.rivalPaddockCards, theirs = carSeconds(this.totalRivalDevelopment / Math.max(1, rivals.length)), yours = carSeconds(this.seasonCarGain);
    return {
      title: yours === theirs ? 'Rivals have the same' : yours > theirs ? 'You have more upgrades' : 'Rivals have more upgrades',
      text: `The upgrades on your car bring ${signedSeconds(-yours)} a lap. Rivals have ${signedSeconds(-theirs)} on average. Everyone pays the same prices under the same cost cap.`,
    };
  }

  carTyreWear(this: AppComponent): string {
    const percent = Math.round((this.partsTyreWear(this.selectedCareerConstructorName) - 1) * 100);
    return percent === 0 ? 'Average' : `${Math.abs(percent)}% ${percent < 0 ? 'less' : 'more'}`;
  }

  /** Parts used this season out of the four allowed, for the blocks on the car page. */
  unitBlocks(this: AppComponent, asset: FantasyAsset): { label: string; blocks: boolean[]; used: number }[] {
    const state = this.powerUnitState(asset);
    return stable(this, `unit-blocks-${state.driverName}`, ([['Engines', state.engineReplacements, allocation.ENGINE_ALLOCATION], ['Gearboxes', state.gearboxReplacements || 0, allocation.GEARBOX_ALLOCATION]] as const).map(([label, replaced, allowed]) => {
      const used = allocation.unitsUsed(replaced);
      return { label, used, blocks: Array.from({ length: Math.max(allowed, used) }, (_, i) => i < used) };
    }));
  }
}
