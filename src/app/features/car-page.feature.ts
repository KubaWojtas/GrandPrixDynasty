import type { AppComponent } from '../app.component';
import type { DevelopmentReport, FantasyAsset, UpgradeKey } from '../app.models';
import * as carDesign from '../domain/car-design';
import type { CarArea } from '../domain/car-design';
import { carSeconds, signedSeconds } from '../domain/car-seconds';
import { placeWord } from '../domain/draft-season';
import * as allocation from '../domain/power-unit-allocation';
import { stable } from './dock.feature';

/** Seconds a lap. `toYou` and `areas` compare with your car: a minus is faster than you. */
export type CarGridRow = { name: string; color: string; own: boolean; place: number; toBest: number; toYou: number; areas: Record<CarArea, number>; working: string };
export type CarTrack = { width: number; height: number; cars: { name: string; color: string; own: boolean; x: number; lane: number }[]; ticks: { x: number; label: string }[] };

const AREA_LABEL: Record<CarArea, string> = { engine: 'Power unit', aero: 'Aero', chassis: 'Chassis' };

/** Helpers for the Car page: plain labels, the team colour and every car in seconds a lap. */
export class CarPageFeature {
  /** The team's colour, used to paint the car. */
  carColor(this: AppComponent): string {
    return this.selectedCareerConstructor?.color || '#e5303b';
  }

  /** What the button on an upgrade area says, in plain words. */
  upgradeButtonLabel(this: AppComponent, key: UpgradeKey): string {
    if (this.careerUpgrades[key] >= 5) return 'Max level';
    if (this.isDevelopmentDisciplineBusy(key) || this.isDevelopmentDisciplinePlanned(key)) return 'Part on its way';
    if (this.developmentProjects.length >= 3) return 'All groups busy';
    if (this.costCapLeft < this.upgradeCost(key)) return 'Over the cost cap';
    if (this.careerBudget < this.upgradeCost(key)) return 'Not enough money';
    return 'Start new part';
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
    const own = team === this.selectedCareerConstructorName, packages = own ? this.installedPackagePoints() : null;
    const points = { engine: 0, aero: 0, chassis: 0 };
    for (const area of carDesign.CAR_AREAS) points[area] = carDesign.AREA_WEIGHT[area] * carDesign.areaStrength(this.carDesignOf(team), this.carLevelsOf(team), area, own ? this.regulationEfficiency(area) : 1) + (packages?.[area] ?? 0);
    // What a rival's packages and small rule changes do is known for the whole car only, so it is split evenly.
    const rest = (rating - points.engine - points.aero - points.chassis) / 3;
    for (const area of carDesign.CAR_AREAS) points[area] += rest;
    return points;
  }

  ownCarWork(this: AppComponent): string {
    return this.developmentProjects.map(project => this.sentence(this.packageCategoryLabel(project.category).toLowerCase())).join(', ') || 'Nothing';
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
    const next = [...this.developmentProjects].sort((a, b) => this.developmentDaysRemaining(a) - this.developmentDaysRemaining(b))[0];
    const part = next ? ` ${this.projectPackage(next)?.name ?? 'A new part'} arrives around ${this.developmentDueDate(next)}.` : '';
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

  /** What a fitted part brings, as far as it was written down when it went on the car. */
  partEffect(this: AppComponent, report: Pick<DevelopmentReport, 'category' | 'seconds' | 'beforeStat' | 'afterStat'>): string {
    if (report.category === 'reliability') {
      const change = Math.round((report.afterStat ?? 0) - (report.beforeStat ?? 0));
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
  partsThisSeason(this: AppComponent): { reports: DevelopmentReport[]; total: string } {
    const reports = this.developmentReports.filter(report => report.year === this.seasonYear);
    const total = reports.reduce((sum, report) => sum + (report.seconds ?? 0), 0);
    return stable(this, 'parts-this-season', { reports, total: total ? `${signedSeconds(total)} a lap` : '' });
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
    const percent = Math.round((this.developmentPackageWearMultiplier - 1) * 100);
    return percent === 0 ? 'Average' : `${Math.abs(percent)}% ${percent < 0 ? 'less' : 'more'}`;
  }

  /** What the fitted packages bring together. */
  packageSeconds(this: AppComponent): string { return `${signedSeconds(carSeconds(-this.developmentPackagePoints))} a lap`; }

  /** Parts used this season out of the four allowed, for the blocks on the car page. */
  unitBlocks(this: AppComponent, asset: FantasyAsset): { label: string; blocks: boolean[]; used: number }[] {
    const state = this.powerUnitState(asset);
    return stable(this, `unit-blocks-${state.driverName}`, ([['Engines', state.engineReplacements, allocation.ENGINE_ALLOCATION], ['Gearboxes', state.gearboxReplacements || 0, allocation.GEARBOX_ALLOCATION]] as const).map(([label, replaced, allowed]) => {
      const used = allocation.unitsUsed(replaced);
      return { label, used, blocks: Array.from({ length: Math.max(allowed, used) }, (_, i) => i < used) };
    }));
  }
}
