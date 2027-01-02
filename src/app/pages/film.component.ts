import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostListener, Input, NgZone, OnDestroy, ViewChild, inject } from '@angular/core';
import type { AppComponent } from '../app.component';
import { BUILDING_SECONDS, buildingFrame } from '../domain/building-film';
import { CAR_SECONDS, carFrame } from '../domain/car-film';
import { part, type FilmFrame } from '../domain/film';
import { FINISH_SECONDS, finishFrame } from '../domain/finish-film';
import { LAP_SECONDS, lapFrame } from '../domain/lap-film';
import { reviewFrame, reviewScenes, sceneAt } from '../domain/review-film';
import { SIGNING_SECONDS, signingFrame } from '../domain/signing-film';
import { stopFrame, stopSeconds } from '../domain/stop-film';
import { TABLE_SECONDS, tableFrame } from '../domain/table-film';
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
  /** Without motion a film is its last picture, and the season review one picture for each scene. */
  private readonly still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  over = this.still;
  /** Only the season review has scenes. */
  scenes: ReturnType<typeof reviewScenes> = [];

  private readonly zone = inject(NgZone);
  private readonly view = inject(ChangeDetectorRef);
  private frame = 0;
  private t = 0;

  ngAfterViewInit(): void {
    this.next.nativeElement.focus({ preventScroll: true });
    if (this.film.kind === 'review') this.scenes = reviewScenes(this.film);
    this.goTo(this.still && !this.scenes.length ? this.seconds : 0);
  }
  ngOnDestroy(): void { cancelAnimationFrame(this.frame); }

  get button(): string {
    if (this.film.kind === 'review') return this.over ? 'To the awards evening' : this.scenes[this.sceneNow + 1]?.name ?? 'Skip to the end';
    if (this.film.kind === 'stop') return 'Back to the race';
    const between = ['car', 'signing', 'building'].includes(this.film.kind);
    if (!this.over) return between ? 'Skip to the end' : 'Skip to the result';
    if (between) return this.g.films.length > 1 || this.g.flight ? 'Continue' : 'Back to the game';
    return this.film.kind === 'finish' && !this.film.sprint ? 'See the championship' : 'See the results';
  }
  /** The results wait behind the film, and the same key would close them too. */
  @HostListener('keydown.escape', ['$event'])
  escape(event: Event): void { event.stopPropagation(); this.press(); }
  get sceneNow(): number { return this.film.kind === 'review' ? sceneAt(this.film, this.t) : 0; }
  get last(): boolean { return this.sceneNow === this.scenes.length - 1; }
  doneOf(scene: { from: number; to: number }): number { return part(this.t, scene.from, scene.to); }
  /** While another film plays one press shows its end or its next scene; after that it goes on. A pit stop closes at once. */
  press(): void {
    if (this.over || this.film.kind === 'stop') return this.g.leaveFilm();
    this.goTo(this.scenes.length && !this.last ? this.scenes[this.sceneNow].to : this.seconds);
  }
  /** On from this moment. */
  goTo(moment: number): void {
    cancelAnimationFrame(this.frame);
    this.t = moment;
    const scene = this.scenes[this.sceneNow];
    if (this.still && scene) this.t = this.last ? this.seconds : scene.to - .001;
    this.over = this.t >= this.seconds;
    this.draw();
    if (!this.over && !this.still) this.zone.runOutsideAngular(() => this.play());
  }

  get seconds(): number {
    switch (this.film.kind) { case 'stop': return stopSeconds(this.film); case 'table': return TABLE_SECONDS; case 'lap': return LAP_SECONDS; case 'finish': return FINISH_SECONDS;
      case 'car': return CAR_SECONDS; case 'signing': return SIGNING_SECONDS; case 'building': return BUILDING_SECONDS; case 'review': return reviewScenes(this.film).at(-1)!.to; }
  }
  private picture(): FilmFrame {
    switch (this.film.kind) { case 'stop': return stopFrame(this.film, this.t); case 'table': return tableFrame(this.film, this.t); case 'lap': return lapFrame(this.film, this.t); case 'finish': return finishFrame(this.film, this.t);
      case 'car': return carFrame(this.film, this.t); case 'signing': return signingFrame(this.film, this.t); case 'building': return buildingFrame(this.film, this.t); case 'review': return reviewFrame(this.film, this.t); }
  }
  private play(): void {
    // A quick race gets quicker stops, but never so quick that the screen only flashes.
    const speed = this.film.kind === 'stop' ? Math.min(2, Math.max(1, this.g.racePlaybackSpeed)) : 1;
    let last = 0;
    const step = (now: number) => {
      // After a pause, such as another tab, the film goes on from where it was.
      this.t = Math.min(this.seconds, this.t + (last ? Math.min(50, now - last) : 0) / 1000 * speed);
      last = now;
      this.over = this.t >= this.seconds;
      this.draw();
      if (!this.over) this.frame = requestAnimationFrame(step);
      else if (this.film.kind === 'stop') this.zone.run(() => this.g.leaveFilm());
    };
    this.frame = requestAnimationFrame(step);
  }
  private draw(): void {
    this.now = this.picture();
    this.art.nativeElement.innerHTML = this.now.art;
    this.view.detectChanges();
  }
}
