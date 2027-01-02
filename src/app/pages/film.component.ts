import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostListener, Input, NgZone, OnDestroy, ViewChild, inject } from '@angular/core';
import type { AppComponent } from '../app.component';
import type { FilmFrame } from '../domain/film';
import { FINISH_SECONDS, finishFrame } from '../domain/finish-film';
import type { Film } from '../features/films.feature';

/**
 * A short film over the whole screen: a drawing, a headline and one button. Without motion it is the last picture.
 * It sits on its element in the parent template (attribute selector).
 */
@Component({
  selector: '[gpdFilm]',
  standalone: true,
  templateUrl: './film.component.html'
})
export class FilmComponent implements AfterViewInit, OnDestroy {
  /** The game: state, numbers and actions. */
  @Input({ required: true }) g!: AppComponent;
  @Input({ required: true }) film!: Film;
  @ViewChild('art') art!: ElementRef<SVGSVGElement>;
  @ViewChild('next') next!: ElementRef<HTMLButtonElement>;
  now: FilmFrame | null = null;
  over = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  private readonly zone = inject(NgZone);
  private readonly view = inject(ChangeDetectorRef);
  private frame = 0;
  private t = 0;

  ngAfterViewInit(): void {
    this.next.nativeElement.focus({ preventScroll: true });
    if (this.over) this.t = this.seconds;
    this.draw();
    if (!this.over) this.zone.runOutsideAngular(() => this.play());
  }
  ngOnDestroy(): void { cancelAnimationFrame(this.frame); }

  get button(): string { return this.over ? 'See the results' : 'Skip to the result'; }
  /** While the film plays one press shows its end; after that it goes on. */
  @HostListener('keydown.escape')
  press(): void {
    if (this.over) return this.g.leaveFilm();
    cancelAnimationFrame(this.frame);
    this.t = this.seconds;
    this.over = true;
    this.draw();
  }

  private get seconds(): number { return FINISH_SECONDS; }
  private play(): void {
    let last = 0;
    const step = (now: number) => {
      // After a pause, such as another tab, the film goes on from where it was.
      this.t = Math.min(this.seconds, this.t + (last ? Math.min(50, now - last) : 0) / 1000);
      last = now;
      this.over = this.t >= this.seconds;
      this.draw();
      if (!this.over) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }
  private draw(): void {
    this.now = finishFrame(this.film, this.t);
    this.art.nativeElement.innerHTML = this.now.art;
    this.view.detectChanges();
  }
}
