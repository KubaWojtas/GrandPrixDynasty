import { Directive, Input, NgZone, OnDestroy, OnInit, inject } from '@angular/core';
import { driverNameAt } from './domain/driver-name-finder';

export type DriverNameLinks = { names: () => string[]; open: (name: string) => void };

/** A name inside one of these keeps doing what the control does, such as opening the mail or the race. */
const CONTROLS = 'button,a,input,select,option,textarea,label,summary,[role="button"],[role="tab"],[contenteditable="true"]';

/**
 * Makes every full driver name on the screen clickable, also inside mails and news. It looks only at the text under
 * the pointer and never changes the page, so new pages get it without extra work.
 */
@Directive({ selector: '[appDriverNameLinks]', standalone: true })
export class DriverNameLinksDirective implements OnInit, OnDestroy {
  @Input({ required: true }) appDriverNameLinks!: DriverNameLinks;
  private readonly zone = inject(NgZone);
  private frame = 0;

  ngOnInit(): void {
    // Outside Angular: otherwise every mouse movement would check the whole page for changes.
    this.zone.runOutsideAngular(() => {
      document.addEventListener('pointermove', this.onMove, { passive: true });
      document.addEventListener('scroll', this.clear, { passive: true, capture: true });
      document.addEventListener('click', this.onClick, true);
    });
  }

  ngOnDestroy(): void {
    document.removeEventListener('pointermove', this.onMove);
    document.removeEventListener('scroll', this.clear, true);
    document.removeEventListener('click', this.onClick, true);
    this.clear();
  }

  private readonly onMove = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      const hit = this.find(event.clientX, event.clientY);
      if (hit) this.show(hit.range); else this.clear();
    });
  };

  private readonly onClick = (event: MouseEvent): void => {
    // `detail` is 0 for clicks from the keyboard or from code: those have no position.
    if (event.button !== 0 || !event.detail || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!window.getSelection()?.isCollapsed) return;
    const hit = this.find(event.clientX, event.clientY);
    if (!hit) return;
    event.preventDefault();
    event.stopPropagation();
    this.clear();
    this.zone.run(() => this.appDriverNameLinks.open(hit.name));
  };

  private find(x: number, y: number): { name: string; range: Range } | null {
    const caret = this.caretAt(x, y);
    if (!caret || caret.node.nodeType !== Node.TEXT_NODE || caret.node.parentElement?.closest(CONTROLS)) return null;
    const found = driverNameAt(caret.node.textContent ?? '', caret.offset, this.appDriverNameLinks.names());
    if (!found) return null;
    const range = document.createRange();
    range.setStart(caret.node, found.start);
    range.setEnd(caret.node, found.end);
    // The browser gives the nearest text, also for empty space: the pointer has to be on the name itself.
    const onName = Array.from(range.getClientRects()).some(box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom);
    return onName ? { name: found.name, range } : null;
  }

  private caretAt(x: number, y: number): { node: Node; offset: number } | null {
    const page = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null; caretRangeFromPoint?: (x: number, y: number) => Range | null };
    const position = page.caretPositionFromPoint?.(x, y);
    if (position) return { node: position.offsetNode, offset: position.offset };
    const range = page.caretRangeFromPoint?.(x, y);
    return range ? { node: range.startContainer, offset: range.startOffset } : null;
  }

  /** Underlines the name with the browser's highlight feature; older browsers only show the hand. */
  private show(range: Range): void {
    document.documentElement.classList.add('on-driver-name');
    const browser = window as unknown as { Highlight?: new (range: Range) => unknown; CSS?: { highlights?: Map<string, unknown> } };
    if (browser.Highlight) browser.CSS?.highlights?.set('driver-name', new browser.Highlight(range));
  }

  private readonly clear = (): void => {
    cancelAnimationFrame(this.frame);
    document.documentElement.classList.remove('on-driver-name');
    (window as unknown as { CSS?: { highlights?: Map<string, unknown> } }).CSS?.highlights?.delete('driver-name');
  };
}
