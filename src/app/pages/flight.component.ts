import { AfterViewInit, Component, ElementRef, Input, NgZone, OnDestroy, ViewChild, inject } from '@angular/core';
import type { AppComponent } from '../app.component';
import { along, angleBetween, dot, onGlobe, type Point } from '../domain/flights';
import { BORDERS, INLAND_SEAS, LAND } from '../domain/world-map';
import type { Flight } from '../features/flight.feature';

const FLIGHT_MS = 3000;
const ARRIVAL_MS = 600;
/** The route is drawn in this many pieces. */
const PIECES = 90;
const LAND_COLOUR = '#323c50', SEA_COLOUR = '#141b28';

const mix = (a: number, b: number, part: number): number => a + (b - a) * part;
const between = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const ease = (x: number): number => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const scaled = (point: Point, size: number): Point => [point[0] * size, point[1] * size, point[2] * size];

const line = (numbers: number[]): Point[] => Array.from({ length: numbers.length / 2 }, (_, i) => onGlobe(numbers[i * 2 + 1] / 10, numbers[i * 2] / 10));
const AREAS = [...LAND.map(ring => ({ ring: line(ring), colour: LAND_COLOUR })), ...INLAND_SEAS.map(ring => ({ ring: line(ring), colour: SEA_COLOUR }))];
const BORDER_LINES = BORDERS.map(line);
const steps = (from: number, to: number, step: number): number[] => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const GRID = [...steps(-180, 160, 20).map(lo => steps(-80, 80, 4).map(la => onGlobe(la, lo))), ...steps(-60, 60, 20).map(la => steps(-180, 180, 4).map(lo => onGlobe(la, lo)))];

/**
 * The flight to the next race on a turning globe. Without motion it is a still map with the whole route.
 * It sits on its element in the parent template (attribute selector).
 */
@Component({
  selector: '[gpdFlight]',
  standalone: true,
  templateUrl: './flight.component.html'
})
export class FlightComponent implements AfterViewInit, OnDestroy {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  @Input({ required: true }) flight!: Flight;
  @ViewChild('map') map!: ElementRef<HTMLCanvasElement>;
  @ViewChild('next') next!: ElementRef<HTMLButtonElement>;
  @ViewChild('flown') flown!: ElementRef<HTMLElement>;
  landed = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  private readonly zone = inject(NgZone);
  private pen!: CanvasRenderingContext2D;
  private sizes?: ResizeObserver;
  private frame = 0;
  private width = 0;
  private height = 0;
  /** How much of the flight, and of the ring that marks the arrival, is done: 0 to 1. */
  private done = this.landed ? 1 : 0;
  private arrival = this.landed ? 1 : 0;
  private start!: Point;
  private end!: Point;
  private angle = 0;
  private path: Point[] = [];
  private plane!: Path2D;
  private planeSide!: Path2D;

  ngAfterViewInit(): void {
    const { from, to } = this.flight;
    this.start = onGlobe(from.latitude, from.longitude);
    this.end = onGlobe(to.latitude, to.longitude);
    this.angle = angleBetween(this.start, this.end);
    this.path = Array.from({ length: PIECES + 1 }, (_, i) => along(this.start, this.end, i / PIECES));
    this.planeSide = new Path2D('M25 0C25-2 21-3.2 16-3.3L6-3.4-5-20-9.5-20-4-3.4-14-3-18.5-9-22-9-20 0Z');
    this.plane = new Path2D(this.planeSide);
    this.plane.addPath(this.planeSide, new DOMMatrix([1, 0, 0, -1, 0, 0]));
    this.pen = this.map.nativeElement.getContext('2d')!;
    this.next.nativeElement.focus({ preventScroll: true });
    this.zone.runOutsideAngular(() => {
      this.sizes = new ResizeObserver(() => this.fit());
      this.sizes.observe(this.map.nativeElement);
      this.fit();
      if (!this.landed) this.fly();
    });
  }
  ngOnDestroy(): void { cancelAnimationFrame(this.frame); this.sizes?.disconnect(); }

  kmText(): string { return `${(Math.round(this.flight.km * ease(this.done) / 10) * 10).toLocaleString('en-GB')} km`; }

  private fly(): void {
    let last = 0;
    const step = (now: number) => {
      // After a pause, such as another tab, the plane goes on from where it was.
      const passed = last ? Math.min(50, now - last) : 0;
      last = now;
      if (this.done < 1) {
        this.done = Math.min(1, this.done + passed / FLIGHT_MS);
        this.flown.nativeElement.textContent = this.kmText();
        if (this.done === 1) this.zone.run(() => this.landed = true);
      } else this.arrival = Math.min(1, this.arrival + passed / ARRIVAL_MS);
      this.draw();
      if (this.arrival < 1) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  private fit(): void {
    const canvas = this.map.nativeElement, density = Math.min(2, devicePixelRatio || 1);
    this.width = canvas.clientWidth; this.height = canvas.clientHeight;
    canvas.width = this.width * density; canvas.height = this.height * density;
    this.pen.setTransform(density, 0, 0, density, 0, 0);
    this.draw();
  }

  private draw(): void {
    const { pen, width, height, angle } = this, { from, to } = this.flight, part = ease(this.done), phone = width <= 800;
    const cx = width * (phone ? .5 : .67), cy = height * (phone ? .33 : .47), base = phone ? Math.min(width * .46, height * .29) : Math.min(width * .31, height * .43);
    // Short flights bring the globe closer, so the route always fills about the same part of the screen.
    const near = between(1.15 / (2 * Math.sin(angle / 2)), 1, 7), r = base * mix(Math.min(near * 1.1, 7.5), near, Math.sin(Math.PI * part));
    // The view turns less than the plane flies, so both ends of a long flight stay in sight.
    const turn = mix(.5, part, between(2.86 / angle - 1, .1, .6));
    let east = to.longitude - from.longitude;
    if (east > 180) east -= 360;
    if (east < -180) east += 360;
    const onRoute = Math.asin(along(this.start, this.end, turn)[2]) * 180 / Math.PI;
    const la = between(mix(mix(from.latitude, to.latitude, turn), onRoute, .6), -50, 50) * Math.PI / 180, lo = (from.longitude + east * turn) * Math.PI / 180;
    const middle: Point = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
    const right: Point = [-Math.sin(lo), Math.cos(lo), 0], up: Point = [-Math.sin(la) * Math.cos(lo), -Math.sin(la) * Math.sin(lo), Math.cos(la)];
    /** Left, top, and above zero on the side you look at. */
    const place = (point: Point): Point => [cx + dot(point, right) * r, cy - dot(point, up) * r, dot(point, middle)];

    const disc = (size: number, fill: CanvasGradient) => { pen.fillStyle = fill; pen.beginPath(); pen.arc(cx, cy, size, 0, 7); pen.fill(); };
    const shade = (x: number, y: number, inner: number, outer: number, first: string, second: string) => {
      const gradient = pen.createRadialGradient(x, y, inner, cx, cy, outer);
      gradient.addColorStop(0, first); gradient.addColorStop(1, second);
      return gradient;
    };
    const stroke = (colour: string, size: number) => { pen.strokeStyle = colour; pen.lineWidth = size; pen.stroke(); };
    /** One line in pieces: what is out of sight is left out. */
    const trace = (points: readonly Point[], seen: (point: Point) => boolean) => {
      let drawing = false;
      for (const point of points) {
        if (!seen(point)) { drawing = false; continue; }
        if (drawing) pen.lineTo(point[0], point[1]); else pen.moveTo(point[0], point[1]);
        drawing = true;
      }
    };
    const onGround = (point: Point) => point[2] > 0;
    const lines = (all: Point[][], colour: string, size: number) => { pen.beginPath(); for (const one of all) trace(one.map(place), onGround); stroke(colour, size); };

    pen.clearRect(0, 0, width, height);
    pen.lineJoin = pen.lineCap = 'round';
    disc(r * 1.14, shade(cx, cy, r * .96, r * 1.14, '#8fa6cf55', '#8fa6cf00'));
    disc(r, shade(cx - r * .4, cy - r * .5, r * .1, r, '#1b2333', '#0c1018'));
    lines(GRID, '#ffffff0d', 1);
    for (const { ring, colour } of AREAS) { if (this.outline(ring, middle, right, up, cx, cy, r)) { pen.fillStyle = colour; pen.fill(); stroke('#5a6780', .8); } }
    lines(BORDER_LINES, SEA_COLOUR, near > 1.6 ? 1.6 : 1);
    disc(r, shade(cx - r * .35, cy - r * .45, r * .3, r, '#090b1000', '#090b10a0'));

    // The route: its shadow on the ground, the way still to go, and the part that is flown, above the ground.
    const lift = Math.min(.16, angle * .11), high = (at: number) => 1 + lift * Math.sin(Math.PI * at);
    const inAir = (at: number) => place(scaled(along(this.start, this.end, at), high(at)));
    const seen = (point: Point) => point[2] > 0 || Math.hypot(point[0] - cx, point[1] - cy) > r;
    const route = this.path.map((point, i) => place(scaled(point, high(i / PIECES)))), piece = Math.floor(part * PIECES), now = inAir(part);
    pen.beginPath(); trace(this.path.map(place), seen); stroke('#00000066', 3);
    pen.setLineDash([2, 8]); pen.beginPath(); trace(route.slice(piece), seen); stroke('#ffffff80', 2); pen.setLineDash([]);
    pen.beginPath(); trace([...route.slice(0, piece + 1), now], seen); stroke('#f53b45', 4);

    const first = place(this.start), last = place(this.end), side = first[0] <= last[0] ? 1 : -1;
    this.pin(first, from.city, -side, '#f4f5f7');
    this.pin(last, to.city, side, '#f53b45');
    if (this.arrival > 0 && this.arrival < 1 && onGround(last)) {
      pen.beginPath(); pen.arc(last[0], last[1], 8 + 34 * (1 - Math.pow(1 - this.arrival, 3)), 0, 7); stroke(`rgba(245,59,69,${1 - this.arrival})`, 3);
    }
    if (this.done < 1 && seen(now)) {
      const before = inAir(Math.max(0, part - .004)), after = inAir(Math.min(1, part + .004));
      this.drawPlane(now[0], now[1], Math.atan2(after[1] - before[1], after[0] - before[0]), mix(.62, 1, Math.sin(Math.PI * part)) * (phone ? 1 : 1.25));
    }
  }

  /** Lays a coast as a path. Where the land turns out of sight the path follows the edge of the globe. False when nothing is in sight. */
  private outline(ring: Point[], middle: Point, right: Point, up: Point, cx: number, cy: number, r: number): boolean {
    const points: { x: number; y: number; edge?: 'in' | 'out' }[] = [];
    let before = ring[ring.length - 1], depthBefore = dot(before, middle);
    for (const point of ring) {
      const depth = dot(point, middle);
      if (depth > 0 !== depthBefore > 0) {
        const k = depthBefore / (depthBefore - depth), cut: Point = [mix(before[0], point[0], k), mix(before[1], point[1], k), mix(before[2], point[2], k)];
        const x = dot(cut, right), y = dot(cut, up), size = Math.hypot(x, y) || 1;
        points.push({ x: x / size, y: y / size, edge: depth > 0 ? 'in' : 'out' });
      }
      if (depth > 0) points.push({ x: dot(point, right), y: dot(point, up) });
      before = point; depthBefore = depth;
    }
    if (points.length < 3) return false;
    const entry = Math.max(0, points.findIndex(point => point.edge === 'in')), pen = this.pen;
    pen.beginPath();
    for (let i = 0; i < points.length; i++) {
      const point = points[(entry + i) % points.length];
      if (i) pen.lineTo(cx + point.x * r, cy - point.y * r); else pen.moveTo(cx + point.x * r, cy - point.y * r);
      if (point.edge !== 'out') continue;
      const next = points[(entry + i + 1) % points.length], angle = Math.atan2(-point.y, point.x);
      let turn = Math.atan2(-next.y, next.x) - angle;
      if (turn > Math.PI) turn -= 2 * Math.PI;
      if (turn < -Math.PI) turn += 2 * Math.PI;
      pen.arc(cx, cy, r, angle, angle + turn, turn < 0);
    }
    pen.closePath();
    return true;
  }

  private pin(at: Point, name: string, side: number, colour: string): void {
    if (at[2] <= 0) return;
    const { pen } = this;
    pen.beginPath(); pen.arc(at[0], at[1], 6, 0, 7); pen.fillStyle = colour; pen.fill(); pen.strokeStyle = '#090b10'; pen.lineWidth = 2; pen.stroke();
    pen.font = '700 15px Inter,Arial,sans-serif'; pen.textAlign = side > 0 ? 'left' : 'right';
    const size = pen.measureText(name).width, x = side > 0 ? Math.min(at[0] + 14, this.width - 12 - size) : Math.max(at[0] - 14, 12 + size);
    pen.lineWidth = 5; pen.strokeStyle = '#090b10cc'; pen.strokeText(name, x, at[1] + 22);
    pen.fillStyle = '#f4f5f7'; pen.fillText(name, x, at[1] + 22);
  }

  private drawPlane(x: number, y: number, angle: number, size: number): void {
    const { pen } = this;
    const at = (left: number, top: number, paint: () => void) => { pen.save(); pen.translate(left, top); pen.rotate(angle); pen.scale(size, size); paint(); pen.restore(); };
    at(x + 5 * size, y + 9 * size, () => { pen.fillStyle = '#00000073'; pen.fill(this.plane); });
    at(x, y, () => {
      pen.fillStyle = '#fff'; pen.fill(this.plane);
      pen.fillStyle = '#c9d0dc'; pen.fill(this.planeSide);
      pen.fillStyle = '#f53b45'; pen.fillRect(-20, -1.6, 9, 3.2);
    });
  }
}
