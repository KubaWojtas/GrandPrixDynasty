import { clamp, easeInOut, easeOut, mix, num, ownTint, part, safe, short, type FilmFrame, type FilmTone } from './film';
import { wholeCar } from './stop-film';

type Race = { place: string; points: number; /** The team's place in the championship after it. */ standing: number; /** Where each of your cars finished; 0 is out of the race. */ cars: { name: string; place: number }[] };
type Side = { name: string; /** Points for your team, race by race. */ points: number[]; ahead: number; podiums: number; wins: number; best: number };
type Year = { place: number; points: number; podiums: number };
export type ReviewFilm = {
  kind: 'review'; year: number; team: string; color: string; teams: number; races: Race[]; drivers: [Side, Side] | null;
  money: { start: number; income: number; expenses: number; left: number; from: string; to: string };
  /** Last year with the same team, or the place you were asked for. */
  last: Year | null; goal: number; now: Year; next: string;
};

type Scene = { name: string; seconds: number; draw: (film: ReviewFilm, t: number) => FilmFrame };
const WHITE = '#f4f5f7', SOFT = '#c3cad6', GREY = '#8b94a3', GOOD = '#4cc38a', WARN = '#e5b053';
const count = (value: number, word: string) => `${value} ${word}${value === 1 ? '' : 's'}`;
const surname = (name: string) => name.split(' ').slice(1).join(' ') || name;
const finish = (place: number) => place ? `P${place}` : 'Out';
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const euro = (amount: number) => amount >= 999_500 ? `€${(amount / 1e6).toFixed(1)}m` : amount >= 1000 ? `€${Math.round(amount / 1000)}k` : `€${Math.round(amount)}`;
type Look = { end?: boolean; middle?: boolean; size?: number; color?: string; seen?: number };
const words = (x: number, y: number, text: string | number, { end, middle, size = 22, color = SOFT, seen = 1 }: Look = {}) =>
  `<text x="${num(x)}" y="${num(y)}" text-anchor="${end ? 'end' : middle ? 'middle' : 'start'}" font-size="${size}" fill="${color}" opacity="${num(seen)}">${safe(String(text))}</text>`;

function season(film: ReviewFilm, t: number): FilmFrame {
  const { races } = film, last = races.length - 1, color = safe(film.color), at = easeInOut(part(t, .3, 3.6)) * last, n = Math.floor(at), share = at - n;
  const x = (race: number) => 60 + race * 584 / Math.max(1, last), y = (place: number) => 50 + (place - 1) * 500 / Math.max(1, film.teams - 1);
  const place = mix(races[n].standing, races[Math.min(last, n + 1)].standing, share), line = [...races.slice(0, n + 1).map((race, i) => `${num(x(i))},${num(y(race.standing))}`), `${num(x(at))},${num(y(place))}`].join('L');
  const done = t > 3.7, ring = part(t, 3.7, 4.1), first = races[0].standing, end = races[last].standing, floor = y(film.teams);
  let grid = '';
  for (let i = 1; i <= film.teams; i++) grid += `<path d="M60 ${num(y(i))}H644" stroke="#232b39" stroke-width="2"/>${words(42, y(i) + 8, i, { end: true, color: GREY })}`;
  return {
    art: `${grid}<path d="M60,${num(floor)}L${line}L${num(x(at))},${num(floor)}Z" fill="${color}" opacity=".1"/><path d="M${line}" fill="none" stroke="${color}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${num(x(at))}" cy="${num(y(place))}" r="11" fill="${WHITE}" stroke="${color}" stroke-width="5"/>`
      + (ring && ring < 1 ? `<circle cx="${num(x(last))}" cy="${num(y(end))}" r="${num(11 + 40 * ring)}" fill="none" stroke="${WHITE}" stroke-width="4" opacity="${num(1 - ring)}"/>` : '')
      + words(60, 596, 'Race 1', { color: GREY }) + words(352, 596, done ? '' : races[Math.round(at)].place, { middle: true, color: WHITE }) + words(644, 596, `Race ${races.length}`, { end: true, color: GREY }),
    kick: `${film.team}, season ${film.year}`, head: done && end === 1 ? 'Champions' : `P${Math.round(place)}`, tone: done && (end === 1 || end < first) ? 'good' : '',
    sub: !done ? 'Your place in the championship, race by race.' : first === end ? 'The same place as after the first race.' : `You were P${first} after the first race and end in P${end}.`,
    facts: [{ label: 'Races', value: String(Math.round(at) + 1) }, { label: 'Points', value: String(Math.round(sum(races.slice(0, n + 1).map(race => race.points)) + (races[n + 1]?.points ?? 0) * share)) }],
  };
}

function weekends(film: ReviewFilm, t: number): FilmFrame {
  const points = film.races.map(race => race.points), most = Math.max(...points), least = Math.min(...points), best = points.indexOf(most), equal = points.filter(value => value === least).length;
  // Of the weekends with the fewest points the one with the worst places is the hardest.
  const depth = (race: Race) => race.points === least ? sum(race.cars.map(car => car.place || 99)) : -1, worst = film.races.reduce((low, race, i) => depth(race) > depth(film.races[low]) ? i : low, 0);
  // A year without points, or with the same points everywhere, has no best or hardest weekend.
  const differ = most > least, top = differ ? easeOut(part(t, 1.6, 2)) : 0, low = differ ? easeOut(part(t, 3, 3.4)) : 0, step = 614 / points.length;
  const height = (value: number) => Math.max(6, value / Math.max(1, most) * 380), color = safe(film.color);
  const bars = points.map((value, i) => {
    const size = height(value) * easeOut(part(t, .2 + i * .04, .7 + i * .04)), marked = i === best && top > 0 || i === worst && low > 0;
    return `<rect x="${num(44 + i * step)}" y="${num(560 - size)}" width="${num(step * .74)}" height="${num(size)}" rx="4" fill="${marked ? i === best ? GOOD : WARN : color}" opacity="${marked ? 1 : num(1 - .65 * top)}"/>`;
  }).join('');
  const sign = (value: number) => value ? `+${value}` : '0';
  const card = (i: number, seen: number, tint: string) => {
    if (!seen) return '';
    const race = film.races[i], x = 44 + i * step + step * .37, left = clamp(x - 140, 10, 410), y = 560 - height(race.points) - 122 + (1 - seen) * 14;
    return `<g opacity="${num(seen)}"><path d="M${num(x)} ${num(y + 96)}v20" stroke="${tint}" stroke-width="4"/><rect x="${num(left)}" y="${num(y)}" width="280" height="96" rx="13" fill="#121722" stroke="${tint}" stroke-width="2"/>${words(left + 18, y + 36, short(race.place, 15), { color: WHITE, size: 25 })}${words(left + 262, y + 37, sign(race.points), { end: true, size: 27, color: tint })}`
      + race.cars.slice(0, 2).map((car, side) => words(side ? left + 262 : left + 18, y + 74, `${short(surname(car.name), 9)} ${finish(car.place)}`, { end: !!side, size: 19 })).join('') + '</g>';
  };
  const show = t > 3 && differ ? worst : best, told = t > 1.6 && differ;
  return {
    art: `<path d="M40 560H660" stroke="#394254" stroke-width="3"/>${bars}${card(best, top, GOOD)}${card(worst, low, WARN)}`,
    kick: 'Points of every race', head: told ? short(film.races[show].place, 18) : count(points.length, 'race'), tone: !told ? '' : show === best ? 'good' : 'bad',
    sub: told ? show === best ? `The best weekend of the year, with ${count(most, 'point')}.` : least ? `The hardest weekend: only ${count(least, 'point')}.` : equal > 1 ? `The hardest of ${equal} weekends without points.` : 'The hardest weekend: no points at all.' : differ || t < 1.6 ? 'One bar for each race weekend.' : most ? 'Every race brought the same points.' : 'This year brought no points.',
    facts: [{ label: 'Best', value: told ? sign(most) : '–', tone: told ? 'good' : '' }, { label: 'Hardest', value: told && t > 3 ? sign(least) : '–', tone: told && t > 3 ? 'bad' : '' }, { label: 'Races with points', value: t > 1.6 ? `${points.filter(value => value > 0).length} of ${points.length}` : '–' }],
  };
}

function duel(film: ReviewFilm, t: number): FilmFrame {
  const sides = film.drivers!, races = film.races.length, at = easeInOut(part(t, .3, 3)) * races, n = Math.floor(at), colors = [safe(film.color), WHITE];
  const now = sides.map(side => sum(side.points.slice(0, n)) + (side.points[n] ?? 0) * (at - n)), totals = sides.map(side => sum(side.points)), most = Math.max(1, ...totals);
  const level = totals[0] === totals[1], best = totals[0] >= totals[1] ? 0 : 1, done = t > 3.1;
  const lane = sides.map((side, i) => {
    const y = 70 + i * 124, x = 130 + now[i] / most * 400;
    return `<rect x="20" y="${y - 50}" width="660" height="106" rx="16" fill="${done && !level && i === best ? ownTint(colors[i]) : '#121722'}" stroke="${done && !level && i === best ? colors[i] : '#262d39'}" stroke-width="2"/><path d="M40 ${y + 8}H${num(x - 90)}" stroke="${colors[i]}" stroke-width="5" opacity=".35" stroke-linecap="round"/><g transform="translate(${num(x - 95)} ${y - 16}) scale(.22)">${wholeCar(colors[i])}</g>${words(40, y - 20, short(surname(side.name), 18), { color: WHITE, size: 24 })}${words(662, y + 16, Math.round(now[i]), { end: true, color: WHITE, size: 38 })}`;
  }).join('');
  const rows: [string, (side: Side) => number, boolean?][] = [['Ahead of the other', side => side.ahead], ['Podiums', side => side.podiums], ['Wins', side => side.wins], ['Best result', side => side.best, true]];
  const table = rows.map(([label, read, place], i) => {
    const seen = easeOut(part(t, 2.9 + i * .25, 3.5 + i * .25)), y = 330 + i * 74, pair = sides.map(read), all = pair[0] + pair[1] || 1, text = (value: number) => place ? value ? `P${value}` : '–' : value;
    const bar = (i: number) => pair[i] ? `<path d="M${i ? 355 : 345} ${y + 22}H${num(350 + (i ? 1 : -1) * (5 + 235 * pair[i] / all * seen))}" stroke="${colors[i]}" stroke-width="10" stroke-linecap="round"/>` : '';
    return seen ? `<g opacity="${num(seen)}">${words(350, y, label, { middle: true, size: 21 })}${words(40, y + 6, text(pair[0]), { size: 32, color: colors[0] })}${words(660, y + 6, text(pair[1]), { end: true, size: 32, color: colors[1] })}${place ? '' : `<path d="M110 ${y + 22}H590" stroke="#232b39" stroke-width="10" stroke-linecap="round"/>${bar(0)}${bar(1)}`}</g>` : '';
  }).join('');
  return {
    art: lane + words(350, 330, `After ${film.races[Math.min(races - 1, Math.round(at))].place}`, { middle: true, color: WHITE, seen: 1 - part(t, 2.7, 2.9) }) + table,
    kick: 'Your two drivers', head: !done ? 'Who was best?' : level ? 'Level' : short(surname(sides[best].name), 16), tone: '',
    sub: !done ? 'Their points for your team, race by race.' : level ? 'Both scored the same points for your team.' : `${sides[best].name} scored ${count(totals[best] - totals[1 - best], 'point')} more than ${sides[1 - best].name}.`,
    facts: sides.map((side, i) => ({ label: surname(side.name), value: count(Math.round(now[i]), 'point') })),
  };
}

function money(film: ReviewFilm, t: number): FilmFrame {
  const { start, income, expenses, left, from, to } = film.money, top = Math.max(1, start + income), height = (value: number) => value / top * 440;
  const shares = [part(t, .2, .8), part(t, .8, 1.7), part(t, 1.8, 2.7), part(t, 2.8, 3.4)].map(easeInOut), done = t > 3.2, more = left - start, scored = film.now.points;
  const column = (i: number, label: string, y: number, value: number, size: number, fill: string, tint: string, sign = '') => shares[i]
    ? `<rect x="${40 + i * 166}" y="${num(y)}" width="124" height="${num(Math.max(4, size))}" rx="8" fill="${fill}"/>${words(102 + i * 166, y - 14, sign + euro(value * shares[i]), { middle: true, size: 28, color: tint })}${words(102 + i * 166, 576, label, { middle: true })}` : '';
  const grown = (value: number, i: number) => height(value) * shares[i], out = Math.min(440, height(expenses)) * shares[2];
  const links = [start, top, left].map((value, i) => shares[i] === 1 ? `<path d="M${164 + i * 166} ${num(540 - height(value))}h42" stroke="${GREY}" stroke-width="2" stroke-dasharray="5 5"/>` : '').join('');
  return {
    art: '<path d="M30 540H670" stroke="#394254" stroke-width="3"/>' + links + column(0, 'Start', 540 - grown(start, 0), start, grown(start, 0), '#5b6475', WHITE)
      + column(1, 'Came in', 540 - height(start) - grown(income, 1), income, grown(income, 1), GOOD, GOOD, '+') + column(2, 'Went out', 540 - height(top), expenses, out, WARN, WARN, '−') + column(3, 'Left', 540 - grown(left, 3), left, grown(left, 3), safe(film.color), WHITE),
    kick: `The money of ${film.year}`, head: done ? euro(left) : t > 1.8 ? 'Money out' : t > .8 ? 'Money in' : 'The start', tone: done && start ? more >= 0 ? 'good' : 'bad' : '',
    sub: done ? start ? `You have ${euro(Math.abs(more))} ${more >= 0 ? 'more' : 'less'} than at the start of the year.` : 'This is left at the end of the year.' : t > 1.8 ? to : t > .8 ? from : 'This was in the bank before the first payment.',
    facts: [{ label: 'Came in', value: t > 1.7 ? euro(income) : '–' }, { label: 'Went out', value: t > 2.7 ? euro(expenses) : '–' }, ...(scored ? [{ label: 'A point cost you', value: done ? euro(expenses / scored) : '–' }] : [])],
  };
}

const PAPER = [WHITE, '#f5c842'];
function confetti(t: number, color: string): string {
  let out = '';
  for (let i = 0; i < 90; i++) {
    const age = t - 1 - (i % 9) * .08;
    if (age <= 0 || age > 3.9) continue;
    const x = 350 + Math.sin(i * 12.9) * 330 * easeOut(part(age, 0, 1.3)), y = 300 - Math.abs(Math.cos(i * 7.3)) * 360 * easeOut(part(age, 0, 1)) + 75 * age * age;
    out += `<rect x="${num(x)}" y="${num(y)}" width="11" height="${num(3 + 6 * Math.abs(Math.sin(age * 6 + i)))}" transform="rotate(${num(age * 160 + i * 40)} ${num(x)} ${num(y)})" fill="${[...PAPER, color][i % 3]}" opacity="${num(1 - part(age, 2.6, 3.9))}"/>`;
  }
  return out;
}
const CUP = '<path d="M-78 -150C-150 -150 -140 -50 -52 -44M78 -150C150 -150 140 -50 52 -44" fill="none" stroke="#c9962b" stroke-width="15" stroke-linecap="round"/><path d="M-86 -176H86C86 -70 52 -8 14 4V48H-14V4C-52 -8 -86 -70 -86 -176Z" fill="#f5c842"/><path d="M30 -176H86C86 -70 52 -8 14 4C40 -40 42 -110 30 -176Z" fill="#c9962b"/><ellipse cy="-176" rx="86" ry="15" fill="#c9962b"/><path d="M-46 48H46L58 78H-58Z" fill="#c9962b"/>';

function year(film: ReviewFilm, t: number): FilmFrame {
  const { last, now, goal, team } = film, won = now.place === 1, come = easeOut(part(t, .1, 1)), done = t > 2.3, color = safe(film.color);
  const rows: [string, string, string, number][] = last
    ? [['Place', `P${last.place}`, `P${now.place}`, last.place - now.place], ['Points', String(last.points), String(now.points), now.points - last.points], ['Podiums', String(last.podiums), String(now.podiums), now.podiums - last.podiums]]
    : [['Place', goal === 1 ? 'P1' : `P${goal} or better`, `P${now.place}`, goal - now.place + .5], ['Points', '', String(now.points), 0], ['Podiums', '', String(now.podiums), 0]];
  const list = rows.map(([label, old, value, better], i) => {
    const seen = easeOut(part(t, 1 + i * .4, 1.5 + i * .4)), go = easeOut(part(t, 1.3 + i * .4, 1.8 + i * .4)), y = 356 + i * 92, tint = better > 0 ? GOOD : better < 0 ? WARN : GREY;
    return seen ? `<g opacity="${num(seen)}"><rect x="30" y="${y}" width="640" height="78" rx="14" fill="#121722" stroke="#262d39" stroke-width="2"/>${words(54, y + 48, label, { size: 25, color: WHITE })}${words(300, y + 50, old, { middle: true, size: old.length > 5 ? 24 : 32, color: GREY })}${words(560, y + 54, value, { middle: true, size: 42, color: WHITE, seen: go })}`
      + (old ? `<path d="M390 ${y + 39}H${num(390 + 70 * go)}${go > .9 ? `M450 ${y + 29}L462 ${y + 39}L450 ${y + 49}` : ''}" fill="none" stroke="${tint}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : '') + '</g>' : '';
  }).join('');
  const up = last ? last.place - now.place : 0, reached = now.place <= goal, extra = last ? now.points - last.points : 0;
  const head = won ? 'Champions!' : !last ? reached ? 'Goal reached' : 'Goal missed' : up ? `${count(Math.abs(up), 'place')} ${up > 0 ? 'up' : 'down'}` : `P${now.place} again`;
  const points = extra ? `with ${count(Math.abs(extra), 'point')} ${extra > 0 ? 'more' : 'fewer'}` : 'with the same points';
  const tone: FilmTone = won || (last ? up > 0 : reached) ? 'good' : last && !up ? '' : 'bad';
  return {
    art: (won ? `<g transform="translate(350 ${num(mix(560, 214, come))}) scale(.92)" opacity="${num(come)}">${CUP}</g>` : `<g transform="translate(${num(mix(-640, 92, come))} 84) scale(.88)">${wholeCar(color)}</g>`)
      + words(300, 336, last ? film.year - 1 : 'The goal', { middle: true, seen: part(t, .9, 1.2) }) + words(560, 336, film.year, { middle: true, color: WHITE, seen: part(t, .9, 1.2) }) + list + (won ? confetti(t, color) : ''),
    kick: `${film.year} in one picture`, head: done ? head : 'The year', tone: done ? tone : '',
    sub: !done ? '' : won ? `${team} wins the team championship.` : !last ? `You were asked for P${goal}${goal > 1 ? ' or better' : ''}, and you end in P${now.place}.` : up ? `${team} goes from P${last.place} to P${now.place}, ${points}.` : `${team} keeps the place of last year, ${points}.`,
    facts: done && film.next ? [{ label: 'Next season', value: film.next }] : [],
  };
}

const scenesOf = (film: ReviewFilm): Scene[] => [{ name: 'The season', seconds: 5, draw: season }, { name: 'Best and hardest', seconds: 5, draw: weekends }, ...(film.drivers ? [{ name: 'Your drivers', seconds: 5.6, draw: duel }] : []), { name: 'The money', seconds: 4.4, draw: money }, { name: 'The year', seconds: 5, draw: year }];
/** The scenes one after the other, with the moment each of them starts and ends. */
export function reviewScenes(film: ReviewFilm): { name: string; from: number; to: number }[] {
  let at = 0;
  return scenesOf(film).map(({ name, seconds }) => ({ name, from: at, to: at += seconds }));
}
/** The scene on screen; the last moment of the film still belongs to the last one. */
export const sceneAt = (film: ReviewFilm, t: number): number => { const scenes = reviewScenes(film), i = scenes.findIndex(scene => t < scene.to); return i < 0 ? scenes.length - 1 : i; };
export function reviewFrame(film: ReviewFilm, t: number): FilmFrame { const i = sceneAt(film, t); return scenesOf(film)[i].draw(film, t - reviewScenes(film)[i].from); }

/** The place of one team after every race. Level on points the name decides, as in the championship table. */
export function standingsByRace(races: readonly Record<string, number>[], teams: readonly string[], own: string): number[] {
  const total: Record<string, number> = Object.fromEntries(teams.map(team => [team, 0]));
  return races.map(race => {
    for (const team of teams) total[team] += race[team] ?? 0;
    return teams.filter(team => total[team] > total[own] || total[team] === total[own] && team.localeCompare(own) < 0).length + 1;
  });
}
