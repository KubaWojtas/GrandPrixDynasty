const DEAL_MS = 1500;

/**
 * Shuffles the cards in this list as a closed pile, deals them to their places and turns them over. Any press ends it.
 * `later` shows something about a card, so it waits until they are open. Nothing moves for players who asked for less motion.
 */
export function dealCards(list: HTMLElement | null, later: ArrayLike<HTMLElement> = []): void {
  if (!list || typeof requestAnimationFrame !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  requestAnimationFrame(() => {
    const cards = Array.from(list.querySelectorAll<HTMLElement>('.draft-card, .friends-cards button')), area = list.getBoundingClientRect(), count = cards.length;
    const moves = cards.flatMap((card, index) => {
      const own = card.getBoundingClientRect(), x = area.left + (area.width - own.width) / 2 - own.left, y = area.top + (area.height - own.height) / 2 - own.top;
      const side = (index % 2 ? 1 : -1) * Math.min(own.width * 0.4, 110), lean = index % 3 - 1;
      const at = (left: number, turn: number, zIndex: number, offset?: number): Keyframe => ({ transform: `translate(${x + left}px, ${y}px) rotate(${turn}deg)`, zIndex, offset, easing: 'cubic-bezier(.77, 0, .175, 1)' });
      const landed = 0.66 + 0.2 * index / count, edge = landed + 0.05;
      return [
        card.animate([
          at(0, lean, index), at(side, side / 24, index, 0.16), at(0, lean, count - index, 0.3), at(-side, -side / 24, count - index, 0.44), at(0, lean, index, 0.56),
          { transform: 'none', zIndex: 0, offset: landed }, { transform: 'scaleY(.04)', offset: edge }, { transform: 'none', offset: edge + 0.05 }, { transform: 'none' },
        ], DEAL_MS),
        card.animate([{ opacity: 1 }, { opacity: 1, offset: edge }, { opacity: 0, offset: edge }, { opacity: 0 }], { duration: DEAL_MS, pseudoElement: '::after' }),
      ];
    });
    for (const element of Array.from(later)) moves.push(element.animate([{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], { duration: DEAL_MS }));
    // A card that is still closed cannot be chosen.
    const end = (event: Event): void => { event.stopPropagation(); moves.forEach(move => move.finish()); };
    list.addEventListener('click', end, { capture: true });
    void Promise.allSettled(moves.map(move => move.finished)).then(() => list.removeEventListener('click', end, { capture: true }));
  });
}
