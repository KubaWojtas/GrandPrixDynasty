import { Component, Input } from '@angular/core';

/** A car seen from above, in a team colour. Drawn around the middle of its <g>, about 48 wide and 106 long. */
@Component({
  selector: 'g[gpdTopCar]',
  standalone: true,
  template: `
    <svg:path d="M-15 -24L15 -30M15 -24L-15 -30M-14 30L14 36M14 30L-14 36" stroke="#39414f" stroke-width="2" />
    <svg:path d="M-23 -37h10v20h-10zM13 -37h10v20h-10zM-24 21h12v23h-12zM12 21h12v23h-12z" fill="#05070a" stroke="#39414f" stroke-linejoin="round" />
    <svg:path class="top-car-body" [attr.fill]="color" d="M-22 -45Q0 -57 22 -45L22 -39L4 -44L-4 -44L-22 -39Z" />
    <svg:path class="top-car-body" [attr.fill]="color" d="M-3.5 -52L3.5 -52L6 -22L13 -9L15 14L8 33L6 48L-6 48L-8 33L-15 14L-13 -9L-6 -22Z" />
    <svg:path class="top-car-body" [attr.fill]="color" d="M-18 46h36v8h-36z" />
    <svg:path d="M-2.5 4L2.5 4L1.5 44L-1.5 44ZM-12 -4L-7 -2L-8 14L-13 12ZM12 -4L7 -2L8 14L13 12ZM-18 49h36v2h-36z" fill="#0b0e14" opacity=".4" />
    <svg:ellipse cy="-9" rx="5" ry="9" fill="#0b0e14" /><svg:circle cy="-6" r="3.4" fill="#f4f5f7" />
  `
})
export class TopCarComponent {
  @Input({ required: true }) color!: string;
}
