import { ChangeDetectionStrategy, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy, SimpleChanges, inject } from '@angular/core';
import { NgFor, NgIf } from '@angular/common';
import { homeAfter, rollOut } from '../domain/coming-home';
import { trackOutlineFor } from '../domain/track-outlines';

/** One car for the map: its gap to the leader in seconds (lapped cars carry the full gap). */
export type TrackMapCar = { name: string; label: string; color: string; own: boolean; gap: number; leader: boolean };

type Placed = { car: TrackMapCar; from: number; to: number; order: number };

const VIEW = 1000;
const PAD = 40;

/**
 * Live race map on the real circuit outline. Each new lap snapshot is driven round the track
 * over the playback interval: the leader goes from the line back to the line while every gap
 * eases from the previous lap's value to the new one, so the cars keep moving between laps.
 */
@Component({
  selector: 'gpd-track-map',
  standalone: true,
  imports: [NgFor, NgIf],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="pw-track" [attr.viewBox]="'0 0 ' + width + ' ' + height" role="img" [attr.aria-label]="(cars.length ? 'Cars on track at ' : 'Map of ') + circuit">
      <path class="pw-track-base" [attr.d]="path"></path>
      <path class="pw-track-line" [attr.d]="path" [class.sc]="flag?.kind === 'sc'" [class.red]="flag?.kind === 'red'"></path>
      <path *ngIf="flagZone" class="pw-track-yellow" [attr.d]="flagZone"></path>
      <line class="pw-track-start" [attr.x1]="start[0] - startNormal[0]" [attr.y1]="start[1] - startNormal[1]" [attr.x2]="start[0] + startNormal[0]" [attr.y2]="start[1] + startNormal[1]"></line>
      <g *ngFor="let car of ordered; trackBy: byName" class="pw-track-car" [class.own]="car.own" [attr.data-car]="car.name">
        <circle [attr.r]="car.own ? 15 : 10" [attr.fill]="car.color"><title>{{ car.label }}</title></circle>
        <text *ngIf="car.own || car.leader" [class.lead]="!car.own" y="-30" text-anchor="middle">{{ car.label }}</text>
      </g>
    </svg>`,
})
export class TrackMapComponent implements OnChanges, OnDestroy {
  /** The race's circuit name, as the calendar spells it. */
  @Input() circuit = '';
  /** Turns a tall track a quarter, for a wide place. */
  @Input() lying = false;
  @Input() cars: TrackMapCar[] = [];
  /** The lap the snapshot belongs to; a new value starts driving that lap. */
  @Input() lap = 0;
  /** Leader's lap time in seconds, to turn gaps into distance. */
  @Input() lapSeconds = 85;
  /** How long one lap takes on screen in milliseconds. */
  @Input() lapMs = 1000;
  /** This is the last lap: after the leader the other cars drive on to the line too. */
  @Input() finish = false;
  /** A flag on track: yellow paints the stretch round the named car, Safety Car and red flag colour the whole lap. */
  @Input() flag: { kind: 'yellow' | 'sc' | 'red'; car: string } | null = null;
  flagZone = '';

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly zone = inject(NgZone);
  path = '';
  width = VIEW;
  height = VIEW;
  start: [number, number] = [0, 0];
  startNormal: [number, number] = [0, 0];
  ordered: TrackMapCar[] = [];
  private points: [number, number][] = [];
  private lengths: number[] = [0];
  private placed: Placed[] = [];
  private lapStart = 0;
  /** Laps of time the cars keep moving: one, and longer on the last lap. */
  private end = 1;
  private frame = 0;
  private shownCircuit = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (this.circuit !== this.shownCircuit) this.buildTrack();
    // Another speed carries on from where the cars are.
    if (changes['lapMs'] && !changes['lap'] && this.lapStart) { const now = performance.now(); this.lapStart = now - (now - this.lapStart) / Math.max(200, changes['lapMs'].previousValue) * Math.max(200, this.lapMs); }
    if (changes['cars']) {
      const before = new Map(this.placed.map(p => [p.car.name, this.currentGap(p)]));
      const lapChanged = !!changes['lap'] && !changes['lap'].firstChange;
      this.placed = this.cars.map(car => ({ car, from: lapChanged ? before.get(car.name) ?? car.gap : car.gap, to: car.gap, order: 0 }));
      [...this.placed].sort((a, b) => this.behind(a.to) - this.behind(b.to)).forEach((p, order) => p.order = order);
      this.end = this.finish ? homeAfter(this.placed.map(p => this.behind(p.to))) : 1;
      this.ordered = [...this.cars].sort((a, b) => Number(a.own) - Number(b.own));
      if (lapChanged) this.lapStart = performance.now(); else if (!this.lapStart) this.lapStart = performance.now() - Math.max(200, this.lapMs) * this.end;
      this.run();
    }
    if (changes['flag'] || changes['cars']) this.flagZone = this.yellowZone();
  }

  /** The stretch of track, a few percent of a lap either side of the car the yellow flag is for. */
  private yellowZone(): string {
    if (this.flag?.kind !== 'yellow') return '';
    const car = this.cars.find(c => c.name === this.flag!.car);
    const centre = car ? -((car.gap % Math.max(30, this.lapSeconds)) / Math.max(30, this.lapSeconds)) : 0.5;
    const pts = Array.from({ length: 21 }, (_, i) => this.at(centre - 0.045 + i * 0.0045));
    return 'M' + pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L');
  }

  ngOnDestroy(): void { cancelAnimationFrame(this.frame); }

  byName = (_: number, car: TrackMapCar) => car.name;

  private progress(now = performance.now()): number {
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    return reduce ? this.end : Math.min(this.end, Math.max(0, (now - this.lapStart) / Math.max(200, this.lapMs)));
  }

  /** The part of a lap a gap in seconds is on the road; a lapped car is only behind by what is left of it. */
  private behind(gap: number): number { const lap = Math.max(30, this.lapSeconds); return (gap % lap) / lap; }

  private currentGap(p: Placed): number { const t = Math.min(1, this.progress()); return p.from + (p.to - p.from) * t; }

  private run(): void {
    cancelAnimationFrame(this.frame);
    this.zone.runOutsideAngular(() => {
      const step = () => {
        const t = this.progress();
        this.draw(t);
        if (t < this.end) this.frame = requestAnimationFrame(step);
      };
      this.frame = requestAnimationFrame(step);
    });
  }

  private draw(t: number): void {
    const root = this.host.nativeElement as HTMLElement;
    const spots = new Map<string, [number, number]>();
    for (const p of this.placed) {
      const node = root.querySelector(`[data-car="${CSS.escape(p.car.name)}"]`);
      if (!node) continue;
      const driven = t - this.behind(p.from + (p.to - p.from) * Math.min(1, t));
      const [x, y] = this.at(this.finish ? rollOut(driven, p.order) : driven);
      spots.set(p.car.name, [x, y]);
      node.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    }
    // When your two cars run close together, the second name drops below its dot.
    const own = this.placed.filter(p => p.car.own && spots.has(p.car.name));
    own.forEach((p, i) => {
      const text = root.querySelector(`[data-car="${CSS.escape(p.car.name)}"] text`);
      if (!text) return;
      const [x, y] = spots.get(p.car.name)!;
      const close = own.slice(0, i).some(q => { const [qx, qy] = spots.get(q.car.name)!; return Math.hypot(qx - x, qy - y) < 110; });
      text.setAttribute('y', close ? '58' : '-30');
    });
    // The leader's name gives way when one of your cars is right next to it.
    const leader = this.placed.find(p => p.car.leader && !p.car.own);
    const label = leader && root.querySelector(`[data-car="${CSS.escape(leader.car.name)}"] text`);
    if (leader && label) {
      const [lx, ly] = spots.get(leader.car.name) ?? [0, 0];
      const crowded = this.placed.some(p => p.car.own && Math.hypot((spots.get(p.car.name)?.[0] ?? -999) - lx, (spots.get(p.car.name)?.[1] ?? -999) - ly) < 120);
      label.setAttribute('opacity', crowded ? '0' : '1');
    }
  }

  private buildTrack(): void {
    this.shownCircuit = this.circuit;
    const outline = trackOutlineFor(this.circuit);
    let raw: [number, number][] = outline
      ? outline.points.split(' ').map(pair => pair.split(',').map(Number) as [number, number])
      : Array.from({ length: 64 }, (_, i) => [0.5 + 0.5 * Math.cos(i / 64 * 2 * Math.PI), 0.3 + 0.3 * Math.sin(i / 64 * 2 * Math.PI)] as [number, number]);
    let w = outline?.width ?? 1, h = outline?.height ?? 0.6;
    if (this.lying && h > w) { raw = raw.map(([x, y]) => [h - y, x]); [w, h] = [h, w]; }
    const scale = VIEW - 2 * PAD;
    this.width = Math.round(w * scale + 2 * PAD);
    this.height = Math.round(h * scale + 2 * PAD);
    this.points = raw.map(([x, y]) => [PAD + x * scale, PAD + y * scale]);
    this.lengths = [0];
    for (let i = 1; i <= this.points.length; i++) {
      const a = this.points[i - 1], b = this.points[i % this.points.length];
      this.lengths.push(this.lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.path = 'M' + this.points.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' L') + ' Z';
    this.start = this.points[0];
    const next = this.points[1] ?? this.start;
    const len = Math.hypot(next[0] - this.start[0], next[1] - this.start[1]) || 1;
    this.startNormal = [-(next[1] - this.start[1]) / len * 18, (next[0] - this.start[0]) / len * 18];
  }

  /** The point a fraction of a lap past the start line, measured along the outline. */
  private at(fraction: number): [number, number] {
    const total = this.lengths[this.lengths.length - 1] || 1;
    const d = (((fraction % 1) + 1) % 1) * total;
    let lo = 1, hi = this.lengths.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (this.lengths[mid] < d) lo = mid + 1; else hi = mid; }
    const a = this.points[lo - 1], b = this.points[lo % this.points.length];
    const r = (d - this.lengths[lo - 1]) / ((this.lengths[lo] - this.lengths[lo - 1]) || 1);
    return [a[0] + (b[0] - a[0]) * r, a[1] + (b[1] - a[1]) * r];
  }
}
