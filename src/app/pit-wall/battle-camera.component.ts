import { ChangeDetectionStrategy, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy, SimpleChanges, ViewChild, inject } from '@angular/core';
import { ROAD, closeUpPose } from '../domain/battle-camera';
import { TopCarComponent } from './top-car.component';

export type CloseUpCar = { name: string; color: string; own: boolean };
/** One lap of a fight, ready to draw. `result` shows once the chaser is past. */
export type CloseUp = { lap: number; position: number; chaser: CloseUpCar; target: CloseUpCar; from: number; to: number; result: '' | 'Past!' | 'Lost'; label: string };

/** A pass is done in this part of the lap, so there is time to read the result. */
const PASS_PART = 0.6;
/** The dashes on the road: their distance, and how fast they go by in units a second. */
const DASH = 34, DASH_SPEED = 90;

/** A close-up of two cars in a fight: the one in front stays in place, the one behind moves with the gap. */
@Component({
  selector: 'gpd-battle-camera',
  standalone: true,
  imports: [TopCarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pw-closeup" role="img" [attr.aria-label]="fight.label">
      <span class="pw-closeup-car"><small>P{{ fight.position + 1 }}</small><b #backName></b></span>
      <svg class="pw-closeup-road" [attr.viewBox]="'0 0 ' + road.width + ' ' + road.height">
        <rect class="pw-closeup-asphalt" [attr.width]="road.width" [attr.height]="road.height" />
        <path class="pw-closeup-edge" [attr.d]="'M0 3H' + road.width + 'M0 ' + (road.height - 3) + 'H' + road.width" />
        <path #dashes class="pw-closeup-dash" [attr.d]="'M0 ' + road.height / 2 + 'H' + (road.width + 40)" />
        <g #target><g gpdTopCar [color]="fight.target.color"></g></g>
        <g #chaser><g gpdTopCar [color]="fight.chaser.color"></g></g>
      </svg>
      <span class="pw-closeup-car front"><small>P{{ fight.position }}</small><b #frontName></b></span>
      <strong #gap></strong>
    </div>`,
})
export class BattleCameraComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) fight!: CloseUp;
  /** How long one lap takes on screen in milliseconds. */
  @Input() lapMs = 1000;
  @ViewChild('backName', { static: true }) private backName!: ElementRef<HTMLElement>;
  @ViewChild('frontName', { static: true }) private frontName!: ElementRef<HTMLElement>;
  @ViewChild('gap', { static: true }) private gap!: ElementRef<HTMLElement>;
  @ViewChild('dashes', { static: true }) private dashes!: ElementRef<SVGElement>;
  @ViewChild('target', { static: true }) private target!: ElementRef<SVGElement>;
  @ViewChild('chaser', { static: true }) private chaser!: ElementRef<SVGElement>;
  readonly road = ROAD;
  private readonly zone = inject(NgZone);
  private lapStart = 0;
  private frame = 0;

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['fight']) return;
    this.lapStart = performance.now();
    cancelAnimationFrame(this.frame);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.zone.runOutsideAngular(() => {
      const step = (now: number) => {
        const t = still ? 1 : Math.max(0, Math.min(1, (now - this.lapStart) / Math.max(200, this.lapMs)));
        this.draw(t);
        if (t < 1) { this.dashes.nativeElement.setAttribute('transform', `translate(${(-(now / 1000 * DASH_SPEED) % DASH).toFixed(1)} 0)`); this.frame = requestAnimationFrame(step); }
      };
      step(this.lapStart);
    });
  }
  ngOnDestroy(): void { cancelAnimationFrame(this.frame); }

  private draw(t: number): void {
    const { from, to, chaser, target, result } = this.fight, part = to < 0 ? Math.min(1, t / PASS_PART) : t;
    const gap = from + (to - from) * part, past = gap < 0, pose = closeUpPose(gap);
    const place = (car: ElementRef<SVGElement>, x: number, side: number) => car.nativeElement.setAttribute('transform', `translate(${x.toFixed(1)} ${(ROAD.height / 2 + side).toFixed(1)}) rotate(90) scale(${pose.scale.toFixed(3)})`);
    // The chaser keeps the near side all the way past, so the cars never drive through each other.
    place(this.chaser, past ? ROAD.front : pose.back, pose.side);
    place(this.target, past ? pose.back : ROAD.front, -pose.side);
    const name = (label: ElementRef<HTMLElement>, car: CloseUpCar) => { label.nativeElement.textContent = car.name; label.nativeElement.classList.toggle('own', car.own); };
    name(this.backName, past ? target : chaser);
    name(this.frontName, past ? chaser : target);
    const text = this.gap.nativeElement;
    text.textContent = past && result ? result : `${Math.abs(gap).toFixed(1)} s`;
    text.className = past && result ? (result === 'Lost' ? 'lost' : 'past') : '';
  }
}
