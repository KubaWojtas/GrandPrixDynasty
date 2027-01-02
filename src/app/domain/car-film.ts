import { clamp, easeInOut, easeOut, mix, num, part, safe, type FilmFrame } from './film';
import { CAR_OUTLINE, wholeCar } from './stop-film';

type Area = { key: 'engine' | 'aero' | 'chassis'; label: string; text: string; tone: 'good' | 'warn' | '' };
export type CarFilm = { kind: 'car'; year: number; team: string; color: string; place: number; cars: number; /** How fast it is, in a sentence. */ speed: string; gap: string; against: string; areas: Area[] };

export const CAR_SECONDS = 4.6;
/** Where the line of an area starts on the car, where it ends, and how far its words stand beside it. */
const SPOTS: Record<Area['key'], [number, number, number, number]> = { engine: [245, 82, -50, -40], chassis: [404, 100, -50, 50], aero: [541, 186, 262, -50] };
const TONES = { good: '#4cc38a', warn: '#e5b053', '': '#f4f5f7' };

export function carFrame(film: CarFilm, t: number): FilmFrame {
  const color = safe(film.color), pull = easeInOut(part(t, .5, 2)), away = Math.pow(part(t, 1.8, 2.6), 3), edge = mix(610, 110, pull), sway = 3 * Math.sin(t * 5), shine = part(t, 2.5, 3.2), seen = t > 2.1;
  let folds = '';
  for (let i = 1; i < 9; i++) {
    const x = mix(-14, edge, i / 9);
    folds += `<path d="M${num(x)} -8Q${num(x + 10 + 14 * pull)} ${num(60 + sway)} ${num(x - 4)} 112T${num(x + 4)} 228" fill="none" stroke="${i % 2 ? '#45536b' : '#1d2534'}" stroke-width="${num(5 + 5 * pull)}"/>`;
  }
  const cloth = away < 1 ? `<g transform="translate(${num(-700 * away)} 0)" opacity="${num(1 - part(away, .6, 1))}"><path d="M-14 4Q${num(edge * .2)} -26 ${num(edge * .5)} -14T${num(edge - 20)} -10Q${num(edge + 22)} ${num(50 + sway)} ${num(edge - 6)} 110T${num(edge - 14)} 232Q${num(edge * .6)} 244 ${num(edge * .4)} 232T-14 218Q-30 110 -14 4Z" fill="#2c374a" stroke="#56657f" stroke-width="2"/>${folds}</g>` : '';
  const spot = (area: Area, i: number) => {
    const [x, from, to, aside] = SPOTS[area.key], share = easeOut(clamp((t - 3 - i * .2) / .4)), up = to < 0;
    const words = (y: number, text: string, fill: string, size: number) => `<text x="${x + aside}" y="${y}" text-anchor="middle" font-size="${size}" fill="${fill}" stroke="#090b10" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${safe(text)}</text>`;
    return share ? `<g opacity="${num(share)}"><path d="M${x} ${from}V${num(mix(from, to, share))}" stroke="#8b94a3" stroke-width="2"/><circle cx="${x}" cy="${from}" r="5" fill="#f4f5f7"/>${words(to + (up ? -44 : 36), area.label, '#c3cad6', 24)}${words(to + (up ? -12 : 70), area.text, TONES[area.tone], 32)}</g>` : '';
  };
  return {
    art: `<defs><clipPath id="filmCar"><path d="${CAR_OUTLINE}"/></clipPath><radialGradient id="filmFloor"><stop offset="0" stop-color="#2b3548"/><stop offset="1" stop-color="#121722"/></radialGradient></defs><circle cx="350" cy="320" r="306" fill="url(#filmFloor)" stroke="#394254" stroke-width="3"/><circle cx="350" cy="320" r="270" fill="none" stroke="#ffffff14" stroke-width="2"/>`
      + `<g transform="translate(55 210)">${wholeCar(color)}${shine > 0 && shine < 1 ? `<g clip-path="url(#filmCar)"><path d="M${num(mix(60, 600, shine))} 40h44l-30 140h-44z" fill="#fff" opacity=".55"/></g>` : ''}${film.areas.map(spot).join('')}${cloth}</g>`,
    kick: `${film.year} season`, head: seen ? 'The new car' : 'Ready?', tone: '',
    sub: seen ? `${film.speed}${film.against ? ` Each part of the car is compared with ${film.against}.` : ''}` : `${film.team} takes the cover off.`,
    facts: [{ label: 'Speed on the grid', value: t > 3 ? `P${film.place} of ${film.cars}` : '–' }, { label: 'To the fastest car', value: t > 3 ? film.gap : '–' }],
  };
}
