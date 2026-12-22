import { AfterViewInit, Directive, ElementRef, NgZone, OnDestroy } from '@angular/core';

/**
 * Puts one highlight behind the active dock item and slides it to the next
 * item when the player changes page. It only reads the dock's own buttons.
 */
@Directive({ selector: '[gpdDockGlider]', standalone: true })
export class DockGliderDirective implements AfterViewInit, OnDestroy {
  private glider?: HTMLElement;
  private mutations?: MutationObserver;
  private resizes?: ResizeObserver;
  private frame = 0;

  constructor(private readonly host: ElementRef<HTMLElement>, private readonly zone: NgZone) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      const nav = this.host.nativeElement;
      const glider = document.createElement('span');
      glider.className = 'dock-glider';
      glider.setAttribute('aria-hidden', 'true');
      nav.prepend(glider);
      this.glider = glider;
      this.mutations = new MutationObserver(() => this.schedule());
      this.mutations.observe(nav, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
      if (typeof ResizeObserver !== 'undefined') {
        this.resizes = new ResizeObserver(() => this.schedule());
        this.resizes.observe(nav);
      }
      this.place();
      // Turn the slide on only after the first placement, so the dock does not sweep in from the left edge.
      requestAnimationFrame(() => requestAnimationFrame(() => glider.classList.add('ready')));
    });
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.frame);
    this.mutations?.disconnect();
    this.resizes?.disconnect();
    this.glider?.remove();
  }

  private schedule(): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.place());
  }

  private place(): void {
    const glider = this.glider;
    if (!glider) return;
    const active = this.host.nativeElement.querySelector<HTMLElement>('.dock-item.active');
    if (!active) {
      glider.style.opacity = '0';
      return;
    }
    glider.style.opacity = '1';
    glider.style.width = `${active.offsetWidth}px`;
    glider.style.height = `${active.offsetHeight}px`;
    glider.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
  }
}
