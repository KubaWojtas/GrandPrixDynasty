import { clamp, easeOut, mix, num, ownTint, part, safe, short, type FilmFrame } from './film';
import { surname } from './storylines';

type OwnCar = { name: string; team: string; /** The place on the road, 0 when the car is out. */ place: number; /** The place with the penalties added. */ official: number; points: number };
export type FinishFilm = {
  kind: 'finish'; race: string; sprint: boolean; color: string;
  /** Everybody who finished, in the order on the road. The gap is in seconds behind the winner. */
  cars: { name: string; color: string; own: boolean; gap: number }[];
  own: OwnCar[];
};

const FIRST = .9, FIELD_SECONDS = 3.7, CLOSEST = .09, SPEED = 880, LINE = 300, ROWS = 10;
export const FINISH_SECONDS = 5.6;

/** When each car crosses the line in the film. Real gaps are squeezed, so a close finish stays close and nobody takes minutes. */
export function crossingTimes(gaps: readonly number[]): number[] {
  const steps = gaps.slice(1).map((gap, i) => Math.sqrt(clamp(gap - gaps[i], .05, 12))), total = steps.reduce((sum, step) => sum + step, 0);
  const spare = Math.max(0, FIELD_SECONDS - CLOSEST * steps.length), scale = total ? Math.min(.35, spare / total) : 0;
  let at = FIRST;
  return [at, ...steps.map(step => at += CLOSEST + step * scale)].slice(0, gaps.length);
}

/** The places in the list: your own cars always, and the front of the field for the rest. */
export function listedPlaces(film: FinishFilm): number[] {
  const own = film.cars.flatMap((car, i) => car.own ? [i] : []), others = film.cars.flatMap((car, i) => car.own ? [] : [i]);
  return [...own, ...others.slice(0, Math.max(0, ROWS - own.length))].sort((a, b) => a - b);
}

const smallCar = (x: number, y: number, color: string) => `<g transform="translate(${num(x)} ${num(y)}) scale(1.25)"><path d="M-15 -24L15 -30M15 -24L-15 -30M-14 30L14 36M14 30L-14 36" stroke="#39414f" stroke-width="2"/><path d="M-23 -37h10v20h-10zM13 -37h10v20h-10zM-24 21h12v23h-12zM12 21h12v23h-12z" fill="#05070a" stroke="#39414f"/><path fill="${color}" d="M-22 -45Q0 -57 22 -45L22 -39L4 -44L-4 -44L-22 -39ZM-3.5 -52L3.5 -52L6 -22L13 -9L15 14L8 33L6 48L-6 48L-8 33L-15 14L-13 -9L-6 -22ZM-18 46h36v8h-36z"/><path d="M-2.5 4L2.5 4L1.5 44L-1.5 44ZM-12 -4L-7 -2L-8 14L-13 12ZM12 -4L7 -2L8 14L13 12Z" fill="#0b0e14" opacity=".4"/><ellipse cy="-9" rx="5" ry="9" fill="#0b0e14"/><circle cy="-6" r="3.4" fill="#f4f5f7"/></g>`;

function flag(t: number): string {
  const corner = (a: number, b: number) => `${num(46 - a * 17)},${num(150 + b * 17 + Math.sin(a * .9 - t * 8) * a * 1.6)}`;
  let squares = '';
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) squares += `<path d="M${corner(i, j)}L${corner(i + 1, j)}L${corner(i + 1, j + 1)}L${corner(i, j + 1)}Z" fill="${(i + j) % 2 ? '#11151d' : '#f4f5f7'}"/>`;
  return `<path d="M46 144V300" stroke="#8b94a3" stroke-width="6" stroke-linecap="round"/>${squares}`;
}

function confetti(t: number, color: string): string {
  let paper = '';
  for (let i = 0; i < 70; i++) {
    const age = t - FIRST - (i % 7) * .09;
    if (age <= 0) continue;
    const x = 220 + Math.sin(i * 12.9) * 210 * easeOut(part(age, 0, 1.2)), y = 300 - Math.abs(Math.cos(i * 7.3)) * 360 * easeOut(part(age, 0, .9)) + 70 * age * age;
    paper += `<rect x="${num(x)}" y="${num(y)}" width="11" height="${num(3 + 6 * Math.abs(Math.sin(age * 6 + i)))}" rx="1" transform="rotate(${num(age * 160 + i * 40)} ${num(x)} ${num(y)})" fill="${[color, '#f4f5f7', '#f5c842'][i % 3]}" opacity="${num(1 - part(age, 2.4, 3.6))}"/>`;
  }
  return paper;
}

const ROAD = (() => {
  let squares = '';
  for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) squares += `<rect x="${60 + i * 20}" y="${LINE - 30 + j * 20}" width="20" height="20"/>`;
  return `<rect x="60" y="-500" width="320" height="1700" fill="#131820"/><path d="M60 -500V1200M380 -500V1200" stroke="#394254" stroke-width="4"/><path d="M220 -500V1200" stroke="#ffffff10" stroke-width="3" stroke-dasharray="30 30"/><rect x="60" y="${LINE - 30}" width="320" height="60" fill="#f4f5f7"/><g fill="#11151d">${squares}</g>`;
})();

export function finishFrame(film: FinishFilm, t: number): FilmFrame {
  const { cars, own } = film, color = safe(film.color), times = crossingTimes(cars.map(car => car.gap)), shown = listedPlaces(film);
  const home = (car: OwnCar) => car.place > 0 && t >= times[car.place - 1], allHome = t >= (times[times.length - 1] ?? FIRST) + .3;
  let road = '', list = '', flash = 0;
  cars.forEach((car, i) => {
    const y = LINE + (times[i] - t) * SPEED, x = i % 2 ? 282 : 158, paint = safe(car.color);
    if (car.own && t > times[i]) flash = Math.max(flash, 1 - part(t, times[i], times[i] + .7));
    if (y > -700 && y < 1100) road += `<path d="M${x - 14} ${num(y + 70)}V${num(y + 190)}M${x + 14} ${num(y + 70)}V${num(y + 190)}" stroke="${paint}" stroke-width="3" opacity=".3"/>${smallCar(x, y, paint)}`;
    const row = shown.indexOf(i), seen = easeOut(part(t, times[i], times[i] + .3));
    if (row < 0 || !seen) return;
    const mine = car.own ? own.find(other => other.name === car.name) : undefined;
    list += `<g transform="translate(${num(mix(466, 436, seen))} ${20 + row * 60})" opacity="${num(seen)}"><rect width="250" height="50" rx="10" fill="${car.own ? ownTint(color) : '#121722'}" stroke="${car.own ? color : '#262d39'}" stroke-width="2"/><text x="40" y="34" text-anchor="end" font-size="26" fill="#f4f5f7">${i + 1}</text><rect x="54" y="13" width="7" height="24" rx="3" fill="${paint}"/><text x="74" y="34" font-size="25" fill="#f4f5f7">${safe(short(surname(car.name), mine?.points ? 9 : 12))}</text>${mine?.points && mine.official === mine.place ? `<text x="238" y="34" text-anchor="end" font-size="24" fill="#4cc38a">+${mine.points}</text>` : ''}</g>`;
  });
  const arrived = own.filter(home).sort((a, b) => a.place - b.place), first = arrived[0], winner = cars[0];
  const moved = allHome ? arrived.filter(car => car.official !== car.place) : [];
  const best = allHome ? Math.min(...arrived.map(car => car.official)) : first?.place, won = best === 1;
  const points = arrived.reduce((sum, car) => sum + car.points, 0);
  let head = 'To the line', sub = 'The leader comes out of the last corner.';
  if (first) {
    head = won && own.some(car => car.official === 1) ? 'You win!' : `P${best}`;
    sub = head === 'You win!' ? `${arrived.find(car => car.official === 1)?.name ?? first.name} wins for ${first.team}.` : `${first.name} is home.${winner.own ? '' : ` ${winner.name} wins the race.`}`;
    if (moved.length) sub = `The penalties change the result: ${moved.map(car => `${surname(car.name)} goes from P${car.place} to P${car.official}`).join(' and ')}.`;
  } else if (winner && t >= FIRST) {
    head = allHome ? 'Out' : 'The flag is out';
    sub = `${winner.name} wins. ${allHome || own.every(car => !car.place) ? 'None of your cars finished.' : 'Where are your cars?'}`;
  } else if (allHome) { head = 'Out'; sub = 'None of your cars finished.'; }
  return {
    art: `${ROAD}${flash ? `<rect x="60" y="${LINE - 30}" width="320" height="60" fill="${color}" opacity="${num(flash * .75)}"/>` : ''}${road}${flag(t)}${list}${own.some(car => car.official === 1) ? confetti(t, color) : ''}`,
    kick: `Last lap, ${film.race}`, head, tone: first ? 'good' : '', sub,
    facts: [
      ...own.map(car => ({ label: surname(car.name), value: !car.place ? 'Out' : home(car) ? `P${allHome ? car.official : car.place}` : '–' })),
      { label: 'Points for your places', value: points ? `+${points}` : allHome ? '0' : '–', tone: points ? 'good' as const : '' as const },
    ],
  };
}
