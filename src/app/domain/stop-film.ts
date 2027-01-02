import { clamp, easeInOut, easeOut, mix, num, part, safe, type FilmFrame } from './film';

export type StopFilm = {
  kind: 'stop'; lap: number; color: string;
  /** The car as it is in the race, so the place is the one after the stop. */
  car: { name: string; position: number };
  from: { tyre: string; color: string } | null; to: { tyre: string; color: string };
  /** What the stop costs without the trouble: the pit lane, the crew and repairs. */
  seconds: number;
  trouble: { seconds: number; cause: string } | null;
  /** A time penalty he served while he stood still. */
  served: number;
};

const ARRIVE = .8, STAND = 2.4, LEAVE = 1, READ = .8, MIDDLE = 320;
const stand = (film: StopFilm): number => STAND + Math.min(4.5, film.trouble?.seconds ?? 0);
export const stopSeconds = (film: StopFilm): number => ARRIVE + stand(film) + LEAVE + READ;

/** Left, top, width and height of each wheel on the car drawing: rear left, rear right, front left, front right. */
const WHEELS = [[72, 20, 78, 42], [72, 158, 78, 42], [408, 24, 62, 38], [408, 158, 62, 38]];
const wheel = ([x, y, w, h]: number[], band: string, dx = 0, dy = 0, seen = 1) => `<g transform="translate(${num(dx)} ${num(dy)})" opacity="${num(seen)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="#050608" stroke="#5a6372" stroke-width="2"/><path d="M${x + 10} ${y + 9}H${x + w - 10}M${x + 10} ${y + h - 9}H${x + w - 10}" stroke="${band}" stroke-width="3" stroke-linecap="round"/></g>`;
/** The painted body of the car. */
export const CAR_OUTLINE = 'M100 98C140 94 170 64 214 62L292 62C322 62 338 82 352 96L392 102C450 105 510 107 552 108Q562 110 552 112C510 113 450 115 392 118L352 124C338 138 322 158 292 158L214 158C170 156 140 126 100 122Z';
/** The car from above without its wheels, nose to the right, middle at 295,110. */
const carBody = (color: string) => {
  const shade = `color-mix(in srgb,${color} 62%,#000)`, edge = '#3a414d';
  return `<path fill="#1a1f28" d="M92 92C140 84 168 50 212 48L300 48C334 50 352 78 370 90L370 130C352 142 334 170 300 172L212 172C168 170 140 136 92 128Z"/><path d="M140 98L100 62M176 90L128 62M140 122L100 158M176 130L128 158M392 104L430 62M420 106L448 62M392 116L430 158M420 114L448 158" stroke="#7d8797" stroke-width="3" stroke-linecap="round"/><rect x="18" y="50" width="30" height="120" rx="4" fill="#c9d0da"/><rect x="18" y="50" width="10" height="120" rx="3" fill="${color}"/><rect x="12" y="42" width="42" height="9" rx="3" fill="${edge}"/><rect x="12" y="169" width="42" height="9" rx="3" fill="${edge}"/><rect x="46" y="101" width="62" height="18" rx="6" fill="#0f1318"/><path fill="${color}" d="${CAR_OUTLINE}"/><path fill="${shade}" d="M120 104C200 97 262 97 304 100L304 120C262 123 200 123 120 116ZM392 104C450 107 510 108 548 109.5L548 110.5C510 112 450 113 392 116Z"/><rect x="284" y="68" width="16" height="15" rx="4" fill="#0f1318"/><rect x="284" y="137" width="16" height="15" rx="4" fill="#0f1318"/><ellipse cx="333" cy="110" rx="24" ry="12" fill="#0b0e13"/><circle cx="327" cy="110" r="7" fill="#f1f3f6"/><path d="M313 110C313 96 346 94 357 106M313 110C313 124 346 126 357 114M357 110H373" fill="none" stroke="#d5dae2" stroke-width="4" stroke-linecap="round"/><path fill="#c9d0da" d="M532 28L568 34Q584 110 568 186L532 192Q548 110 532 28Z"/><path d="M548 42Q564 110 548 178" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/><rect x="526" y="21" width="46" height="9" rx="3" fill="${edge}"/><rect x="526" y="190" width="46" height="9" rx="3" fill="${edge}"/>`;
};
/** The car on its wheels. */
export const wholeCar = (color: string) => WHEELS.map(place => wheel(place, '#8b94a3')).join('') + carBody(color);
const person = (x: number, y: number, turn: number, suit: string, helmet = '#f1f3f6') => `<g transform="translate(${num(x)} ${num(y)}) rotate(${turn})"><path d="M8 -13Q22 -12 30 -5M8 13Q22 12 30 5" fill="none" stroke="${suit}" stroke-width="8" stroke-linecap="round"/><rect x="-11" y="-19" width="24" height="38" rx="11" fill="${suit}"/><circle r="10.5" fill="${helmet}"/><path d="M4 -8A9 9 0 0 1 4 8" fill="none" stroke="#11151d" stroke-width="4"/></g>`;
const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function stopFrame(film: StopFilm, t: number): FilmFrame {
  const color = safe(film.color), suit = `color-mix(in srgb,${color} 50%,#11151d)`, standing = stand(film), s = t - ARRIVE, go = s - standing, { trouble, car } = film;
  const late = [0, trouble ? standing - 2.25 : .15, .1, .05], jackSlips = !!trouble?.cause.includes('jack');
  const stuck = !!trouble && s > .5 && s < standing - 1.9, blink = stuck && Math.sin(t * 14) > 0 ? '#e5b053' : undefined;
  const top = go > 0 ? mix(MIDDLE, -560, Math.pow(part(go, 0, LEAVE), 3)) : mix(1230, MIDDLE, easeOut(part(t, 0, ARRIVE)));
  const at = (y: number) => `translate(350 ${num(y)}) rotate(-90) scale(.95) translate(-295 -110)`;
  const near = s > -.35 && go < .05 ? easeOut(part(s, -.35, .1)) * (1 - part(go, -.15, .05)) : 0, still = s > 0 && go < 0;
  const before = film.from?.color ?? '#8b94a3';
  let wheels = '', crew = '';
  WHEELS.forEach((place, i) => {
    const side = i % 2 ? 1 : -1, off = easeInOut(part(s, .3 + late[i], .75 + late[i])), on = easeInOut(part(s, .95 + late[i], 1.5 + late[i]));
    const x = place[0] + place[2] / 2, base = i % 2 ? 179 : 41, slow = i === 1 && !jackSlips;
    if (off < 1) wheels += wheel(place, before, 0, side * off * 96, 1 - part(off, .7, 1));
    if (on > 0) wheels += wheel(place, film.to.color, mix(-66, 0, on), side * mix(96, 0, on));
    if (s > -1 && go < .4) crew += person(x, base + side * (62 + 34 * (1 - near)), -90 * side, suit, slow ? blink : undefined) + person(x - 62, base + side * (84 + 22 * (1 - near)), -72 * side, suit) + person(x + 62, base + side * (84 + 22 * (1 - near)), -108 * side, suit);
    if (stuck && slow) crew += `<rect x="${place[0] - 8}" y="${place[1] - 8}" width="${place[2] + 16}" height="${place[3] + 16}" rx="16" fill="none" stroke="#e5b053" stroke-width="4" opacity="${num(.55 + .45 * Math.sin(t * 9))}"/>`;
  });
  const lifted = (jackSlips && stuck ? .25 + .25 * Math.sin(t * 9) : part(s, 0, .2)) * (1 - part(go, -.3, -.05));
  if (s > -1 && go < .6) crew += person(mix(660, 606, lifted), 110 - 90 * part(go, -.3, .1), 180, suit, jackSlips ? blink : undefined) + person(mix(-70, -16, lifted), 110, 0, suit);
  const gone = go >= 0, clock = (film.seconds + (trouble?.seconds ?? 0)) * clamp(t / (ARRIVE + standing + LEAVE)), out = go >= LEAVE;
  const label = trouble && stuck ? `<text x="592" y="560" text-anchor="end" font-size="26" fill="#e5b053" stroke="#090b10" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${safe(sentence(trouble.cause.replace(/^an? /, '').replace(' that ', ' ')))}</text>` : '';
  return {
    art: `<rect x="120" y="-500" width="460" height="1700" fill="#131820"/><path d="M120 -500V1200M580 -500V1200" stroke="#394254" stroke-width="4"/><path d="M208 40H492M208 604H492M208 40V604M492 40V604" stroke="${color}" stroke-opacity=".5" stroke-width="5" stroke-dasharray="26 16"/><g transform="${at(top)}">${still ? `<ellipse cx="295" cy="110" rx="250" ry="${num(70 + 10 * lifted)}" fill="#000" opacity="${num(.35 * lifted)}"/>` : WHEELS.map(place => wheel(place, gone ? film.to.color : before)).join('')}${carBody(color)}</g><g transform="${at(MIDDLE)}">${still ? wheels : ''}${crew}</g><g transform="translate(626 60)"><rect x="-27" y="-37" width="54" height="104" rx="14" fill="#11151d" stroke="#394254" stroke-width="2"/><circle cy="-9" r="17" fill="${gone ? '#33191c' : '#f53b45'}"/><circle cy="38" r="17" fill="${gone ? '#4cc38a' : '#14271f'}"/></g>${label}`,
    kick: `Lap ${film.lap}, pit stop`, head: `${clock.toFixed(1)} s`, tone: trouble && s > .5 ? 'bad' : out ? 'good' : '',
    sub: `${car.name} ${film.from && film.from.tyre !== film.to.tyre ? `goes from ${film.from.tyre.toLowerCase()} to ${film.to.tyre.toLowerCase()} tyres` : `gets new ${film.to.tyre.toLowerCase()} tyres`}. The clock is the time the stop costs.`,
    facts: [
      ...(trouble ? [{ label: sentence(trouble.cause), value: gone ? `+${trouble.seconds.toFixed(1)} s` : '–', tone: gone ? 'bad' as const : '' as const }] : []),
      ...(film.served ? [{ label: 'Penalty served', value: `${film.served} s` }] : []),
      { label: 'Back in', value: out ? `P${car.position}` : '–' },
    ],
  };
}
