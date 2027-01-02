import { mix, num, part, safe, type FilmFrame } from './film';

export type BuildingFilm = { kind: 'building'; name: string; inText: string; level: number; highest: number; days: number; color: string; /** What it does for the team now. */ effect: string };

export const BUILDING_SECONDS = 4.4;
type Point = [number, number, number?];
const SIZE = 34;
/** A place on the ground, seen from the corner. */
const iso = ([x, y, z = 0]: Point): string => `${num(350 + (x - y) * .866 * SIZE)},${num(250 + (x + y) * .5 * SIZE - z * SIZE)}`;
const at = (x: number, y: number, z = 0): [number, number] => iso([x, y, z]).split(',').map(Number) as [number, number];
const face = (corners: Point[], fill: string, more = '') => `<path d="M${corners.map(iso).join('L')}Z" fill="${fill}" ${more}/>`;
type Paint = [string, string, string];
const GREY: Paint = ['#4a566c', '#323c50', '#262e3e'];

/** A block with windows. `lit` is the share of them with the light on. */
function block(x: number, y: number, w: number, d: number, h: number, [roof, front, side]: Paint, lit = 1, rows = 2): string {
  let out = face([[x, y + d], [x + w, y + d], [x + w, y + d, h], [x, y + d, h]], front) + face([[x + w, y], [x + w, y + d], [x + w, y + d, h], [x + w, y, h]], side) + face([[x, y, h], [x + w, y, h], [x + w, y + d, h], [x, y + d, h]], roof);
  const wide = Math.floor(w / .8), deep = Math.floor(d / .8), all = (wide + deep) * rows;
  for (let row = 0; row < rows && .68 + row * .72 <= h; row++) for (let i = 0; i < wide + deep; i++) {
    const z = .38 + row * .72, fill = lit * all > row * (wide + deep) + i ? '#ffdf9a' : '#151b26', from = i < wide ? x + .2 + i * .8 : y + .2 + (i - wide) * .8;
    out += i < wide ? face([[from, y + d, z], [from + .45, y + d, z], [from + .45, y + d, z + .34], [from, y + d, z + .34]], fill) : face([[x + w, from, z], [x + w, from + .45, z], [x + w, from + .45, z + .34], [x + w, from, z + .34]], fill);
  }
  return out;
}
const tree = (x: number, y: number) => { const [left, top] = at(x, y); return `<ellipse cx="${left}" cy="${top}" rx="11" ry="6" fill="#0007"/><circle cx="${left}" cy="${num(top - 15)}" r="13" fill="#2c5546"/>`; };
const height = (level: number) => level ? .9 + .8 * level : 0;

const X = 1.2, Y = .8, W = 3.4, D = 3.2;
export function buildingFrame(film: BuildingFilm, t: number): FilmFrame {
  const color = safe(film.color), paint: Paint = [`color-mix(in srgb,${color} 75%,#fff)`, `color-mix(in srgb,${color} 75%,#11151d)`, `color-mix(in srgb,${color} 50%,#11151d)`];
  const top = height(film.level), tall = mix(height(film.level - 1), top, part(t, .4, 2.9)), done = t > 2.95, work = 1 - part(t, 2.95, 3.5);
  const foot = at(X - .5, Y - .3), head = at(X - .5, Y - .3, 5), turn = Math.sin(t * 1.9) * .9, arm = [head[0] + 150 * Math.cos(turn), head[1] + 34 * Math.sin(turn)], hook = mix(40, 118, (t * 1.3) % 1);
  const poles: [Point, Point][] = [];
  for (let i = 0; i <= 4; i++) {
    const share = i / 4, z = (top + .1) * share;
    poles.push([[X + W * share, Y + D], [X + W * share, Y + D, top + .1]], [[X + W, Y + D * share], [X + W, Y + D * share, top + .1]]);
    if (i) poles.push([[X, Y + D, z], [X + W, Y + D, z]], [[X + W, Y, z], [X + W, Y + D, z]]);
  }
  const crane = work > 0 ? `<g opacity="${num(work)}"><path d="${poles.map(pole => `M${pole.map(iso).join('L')}`).join('')}" stroke="#e5b053" stroke-width="2" stroke-opacity=".75" fill="none"/><path d="M${num(head[0] - 45 * Math.cos(turn))},${num(head[1] - 10 * Math.sin(turn))}L${arm.map(num).join()}" stroke="#e5b053" stroke-width="6"/><path d="M${arm.map(num).join()}V${num(arm[1] + hook)}" stroke="#c3cad6" stroke-width="2"/><rect x="${num(arm[0] - 13)}" y="${num(arm[1] + hook)}" width="26" height="12" rx="2" fill="#8b94a3"/></g>` : '';
  return {
    art: face([[-5, -5], [7, -5], [7, 7], [-5, 7]], '#151b26', 'stroke="#394254" stroke-width="2"') + face([[-5, -.9], [7, -.9], [7, .1], [-5, .1]], '#202836') + face([[-.2, -5], [.7, -5], [.7, 7], [-.2, 7]], '#202836')
      + block(-4.4, -4.4, 3.6, 2.9, 2.1, GREY) + block(1.3, -4.4, 4.8, 2.9, 1.5, GREY) + tree(6.4, -3.2) + tree(-4.5, .8) + block(-4.2, 1, 3.3, 2.2, 1.5, GREY) + block(-4.2, 4, 3.3, 2.2, 2, GREY) + tree(-2.5, 6.6)
      + face([[X - .4, Y - .3], [X + W + .4, Y - .3], [X + W + .4, Y + D + .4], [X - .4, Y + D + .4]], done ? '#2a3446' : '#3b3329')
      + (work > 0 ? `<path d="M${foot.join()}L${head.join()}" stroke="#e5b053" stroke-width="7" opacity="${num(work)}"/>` : '') + (tall > 0 ? block(X, Y, W, D, tall, paint, part(t, 3, 3.7), film.level + 1) : '') + crane
      + block(1.3, 5, 1.6, 1.2, .8, GREY, 1, 1) + tree(4.1, 5.8) + tree(5.6, 5.4),
    kick: film.name, head: done ? film.level > 1 ? `Level ${film.level}` : 'Open' : 'Almost done', tone: done ? 'good' : '',
    sub: done ? `The ${film.level > 1 ? 'better' : 'new'} ${film.inText} is finished. ${film.effect}.` : 'The builders do the last work.',
    facts: [{ label: 'Building time', value: `${film.days} days` }, { label: 'Level', value: done ? `${film.level} of ${film.highest}` : '–' }],
  };
}
