import { NgFor, NgIf } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy, SimpleChanges, inject } from '@angular/core';
import { ROAD, type CloseUpCar } from '../domain/battle-camera';
import { SLIDE, STILL, eventPose, type EventKind } from '../domain/event-camera';
import { TopCarComponent } from './top-car.component';

/** One event of a lap, ready to draw. */
export type EventCloseUp = { lap: number; kind: EventKind; text: string; label: string; cars: (CloseUpCar & { position: number })[] };

/** Road that goes by in a lap at full speed, and the distance of the dashes and the stones. */
const LAP_ROAD = 540, DASH = 34, STONES = 80;
/** Points in the marks of a sliding car. */
const MARKS = 14;

/** A close-up of a crash, a contact, a car in trouble or the Safety Car. It plays once in the lap it happens. */
@Component({
  selector: 'gpd-event-camera',
  standalone: true,
  imports: [NgFor, NgIf, TopCarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pw-closeup event" [class.single]="!front" role="img" [attr.aria-label]="event.label">
      <span class="pw-closeup-car"><small>P{{ event.cars[0].position }}</small><b [class.own]="event.cars[0].own">{{ event.cars[0].name }}</b></span>
      <svg class="pw-closeup-road" [attr.viewBox]="'0 0 ' + road.width + ' ' + road.height">
        <rect class="pw-closeup-asphalt" [attr.width]="road.width" [attr.height]="road.height" />
        <g *ngIf="gravel"><rect class="pw-closeup-gravel" y="33" [attr.width]="road.width" height="15" /><g data-part="stones"><circle *ngFor="let stone of stones" class="pw-closeup-stone" [attr.cx]="stone[0]" [attr.cy]="stone[1]" r="1" /></g></g>
        <path class="pw-closeup-edge" [attr.d]="'M0 3H' + road.width + 'M0 ' + (gravel ? 32 : road.height - 3) + 'H' + road.width" />
        <path data-part="dashes" class="pw-closeup-dash" [attr.d]="'M0 ' + (gravel ? 17 : road.height / 2) + 'H' + (road.width + 40)" />
        <path data-part="marks" class="pw-closeup-marks" />
        <g data-part="smoke" class="pw-closeup-smoke" opacity="0"><circle cx="-34" r="5" /><circle cx="-47" cy="-3" r="7" /><circle cx="-64" cy="-1" r="9" /></g>
        <g *ngIf="event.kind === 'safety-car'" transform="translate(284 24)"><rect class="pw-closeup-sc" x="-20" y="-9" width="40" height="18" rx="6" /><rect x="-9" y="-7" width="17" height="14" rx="3" fill="#0b0e14" /><rect class="pw-closeup-light" x="-3" y="-7" width="4" height="14" /></g>
        <g *ngFor="let car of event.cars" data-part="car"><g gpdTopCar [color]="car.color"></g></g>
        <path *ngIf="event.kind === 'puncture'" data-part="sparks" class="pw-closeup-flash" d="M-20 8L-28 10M-22 3L-32 4" />
        <path data-part="flash" class="pw-closeup-flash" d="M-10 0H10M0 -10V10M-7 -7L7 7M7 -7L-7 7" opacity="0" />
      </svg>
      <span class="pw-closeup-car front" *ngIf="front as car"><small>P{{ car.position }}</small><b [class.own]="car.own">{{ car.name }}</b></span>
      <strong [class.lost]="event.kind === 'crash' || event.kind === 'breakdown'">{{ event.text }}</strong>
    </div>`,
})
export class EventCameraComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) event!: EventCloseUp;
  /** How long one lap takes on screen in milliseconds. */
  @Input() lapMs = 1000;
  readonly road = ROAD;
  readonly stones = Array.from({ length: 60 }, (_, index) => [(index * 73) % (ROAD.width + STONES), 36 + (index * 7) % 10]);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly zone = inject(NgZone);
  private frame = 0;

  get front(): EventCloseUp['cars'][number] | null { return this.event.kind === 'contact' ? this.event.cars[1] : null; }
  get gravel(): boolean { return this.event.kind === 'wide' || this.event.kind === 'crash'; }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['event']) return;
    cancelAnimationFrame(this.frame);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.zone.runOutsideAngular(() => {
      // The parts are in the page from the first frame on.
      let start = 0;
      const step = (now: number) => {
        start ||= now;
        const t = still ? 1 : Math.min(1, (now - start) / Math.max(200, this.lapMs));
        this.draw(still ? STILL[this.event.kind] : t);
        if (t < 1) this.frame = requestAnimationFrame(step);
      };
      this.frame = requestAnimationFrame(step);
    });
  }
  ngOnDestroy(): void { cancelAnimationFrame(this.frame); }

  private draw(t: number): void {
    const { kind } = this.event, pose = eventPose(kind, t), gone = pose.road * LAP_ROAD, slide = SLIDE[kind], first = pose.cars[0];
    const parts = (name: string) => Array.from((this.host.nativeElement as HTMLElement).querySelectorAll(`[data-part="${name}"]`));
    const set = (name: string, attribute: string, value: string) => { for (const part of parts(name)) part.setAttribute(attribute, value); };
    parts('car').forEach((node, index) => { const car = pose.cars[index]; node.setAttribute('transform', `translate(${car.x.toFixed(1)} ${car.y.toFixed(1)}) rotate(${(90 + car.turn).toFixed(1)}) scale(${car.scale})`); });
    set('dashes', 'transform', `translate(${(-(gone % DASH)).toFixed(1)} 0)`);
    set('stones', 'transform', `translate(${(-(gone % STONES)).toFixed(1)} 0)`);
    set('smoke', 'transform', `translate(${first.x.toFixed(1)} ${first.y.toFixed(1)})`);
    set('smoke', 'opacity', pose.smoke.toFixed(2));
    set('sparks', 'transform', `translate(${first.x.toFixed(1)} ${first.y.toFixed(1)})`);
    set('flash', 'transform', 'translate(231 24)');
    set('flash', 'opacity', pose.flash.toFixed(2));
    if (!slide || t <= slide[0]) return set('marks', 'd', '');
    // The marks stay on the road, so they move away with it.
    const end = Math.min(t, slide[1]), points = Array.from({ length: MARKS }, (_, index) => { const then = eventPose(kind, slide[0] + (end - slide[0]) * index / (MARKS - 1)); return `${(then.cars[0].x - gone + then.road * LAP_ROAD).toFixed(1)} ${then.cars[0].y.toFixed(1)}`; });
    set('marks', 'd', `M${points.join('L')}`);
  }
}
