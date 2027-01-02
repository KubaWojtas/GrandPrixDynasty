import { clamp, easeInOut, easeOut, mix, num, part, safe, type FilmFrame } from './film';
import { surname } from './storylines';
import { trackOutlineFor } from './track-outlines';

type Row = { name: string; position: number; status: string; fantasy: boolean; /** His lap in seconds. */ seconds: number };
type Lap = { name: string; seconds: number };
export type LapFilm = {
  kind: 'lap'; session: string; race: string; circuit: string; color: string;
  own: Lap & { place: number }; rival: Lap;
  /** What the lap decides: the next session, or the order of the last one. */
  decides: { through: boolean; next: string } | null;
};

/** Your driver is in danger when his lap is this close to the cut-off. */
const CLOSE_SECONDS = .25;
/** The lap worth watching: near the cut-off in an early session, and your best car against pole in the last one. */
export function lapToShow(rows: readonly Row[], last: boolean): { own: Row; rival: Row; through: boolean } | null {
  const cut = rows.findIndex(row => row.status.startsWith('Eliminated'));
  if (last) {
    const own = rows.find(row => row.fantasy), rival = own === rows[0] ? rows[1] : rows[0];
    return own && rival ? { own, rival, through: true } : null;
  }
  if (cut < 1) return null;
  const laps = rows.flatMap((own, i) => own.fantasy ? [{ own, rival: rows[i < cut ? cut : cut - 1], through: i < cut }] : []);
  const away = (lap: typeof laps[number]) => Math.abs(lap.own.seconds - lap.rival.seconds);
  return laps.filter(lap => away(lap) <= CLOSE_SECONDS).sort((a, b) => away(a) - away(b))[0] ?? null;
}

const START = .3, DRIVING = 4, END = START + DRIVING;
export const LAP_SECONDS = 5.4;

type Track = { points: [number, number][]; lengths: number[] };
const tracks = new Map<string, Track>();
/** The circuit in the middle of the picture, closed at the start line. */
function trackOf(circuit: string): Track {
  const known = tracks.get(circuit), outline = trackOutlineFor(circuit);
  if (known || !outline) return known ?? { points: [[350, 320], [350, 320]], lengths: [0, 1] };
  const scale = Math.min(580 / outline.width, 540 / outline.height), left = 350 - outline.width * scale / 2, top = 320 - outline.height * scale / 2;
  const points = outline.points.split(' ').map(pair => pair.split(',').map(Number)).map(([x, y]): [number, number] => [left + x * scale, top + y * scale]);
  points.push(points[0]);
  const lengths = [0];
  points.slice(1).forEach((point, i) => lengths.push(lengths[i] + Math.hypot(point[0] - points[i][0], point[1] - points[i][1])));
  const track = { points, lengths };
  tracks.set(circuit, track);
  return track;
}
function at({ points, lengths }: Track, share: number): [number, number] {
  const way = clamp(share) * lengths[lengths.length - 1], i = Math.max(1, lengths.findIndex(length => length >= way)), step = (way - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
  return [mix(points[i - 1][0], points[i][0], step), mix(points[i - 1][1], points[i][1], step)];
}
const line = (points: readonly [number, number][]) => points.map(point => point.map(num).join()).join('L');
const label = (x: number, y: number, text: string, side: 1 | -1, color: string) => {
  // A name near the edge turns to the other side, so it stays in the picture.
  const turned = side > 0 ? x > 520 : x < 180, way = turned ? -side : side;
  return `<text x="${num(x + way * 22)}" y="${num(y)}" text-anchor="${way > 0 ? 'start' : 'end'}" font-size="26" fill="${color}" stroke="#090b10" stroke-width="5" paint-order="stroke" stroke-linejoin="round">${safe(text)}</text>`;
};
const lapTime = (seconds: number) => { const minutes = Math.floor(seconds / 60); return `${minutes}:${(seconds - minutes * 60).toFixed(3).padStart(6, '0')}`; };

export function lapFrame(film: LapFilm, t: number): FilmFrame {
  const { own, rival, decides } = film, gap = own.seconds - rival.seconds, color = safe(film.color), track = trackOf(film.circuit);
  // The space between the cars is drawn larger than it is, or nobody would see it.
  const apart = Math.sign(gap || -1) * clamp(Math.abs(gap) * .35, .015, .1), run = part(t, START, END), way = (easeInOut(run) * .35 + run * .65) * (1 + Math.abs(apart)), space = part(way, 0, 1) ** 2;
  const mine = Math.min(1, way - Math.max(0, apart) * space), his = Math.min(1, way + Math.min(0, apart) * space), home = mine >= .9999;
  const driven = track.points.filter((_, i) => track.lengths[i] < mine * track.lengths[track.lengths.length - 1]), car = at(track, mine), other = at(track, his), line0 = track.points[0], ring = part(t, END, END + .7);
  const fast = decides ? decides.through : own.place === 1, tone = fast ? '#4cc38a' : '#e5b053', difference = `${Math.abs(gap).toFixed(3)} s ${gap > 0 ? 'behind' : 'ahead of'} ${rival.name}`;
  const against = decides ? 'Time to beat' : gap > 0 ? 'Pole time' : 'Second time';
  return {
    art: `<path d="M${line(track.points)}" fill="none" stroke="#2a3343" stroke-width="22" stroke-linejoin="round" stroke-linecap="round"/><path d="M${line([...driven, car])}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${num(line0[0])}" cy="${num(line0[1])}" r="9" fill="#f4f5f7"/>`
      + (his < .9999 ? `<circle cx="${num(other[0])}" cy="${num(other[1])}" r="14" fill="#3a414d" stroke="#f4f5f7" stroke-width="3"/>${label(other[0], other[1] - 20, surname(rival.name), 1, '#c3cad6')}` : '')
      + `<circle cx="${num(car[0])}" cy="${num(car[1])}" r="15" fill="${color}" stroke="#090b10" stroke-width="4"/>${home ? '' : label(car[0], car[1] + 36, surname(own.name), -1, '#f4f5f7')}`
      + (ring > 0 && ring < 1 ? `<circle cx="${num(line0[0])}" cy="${num(line0[1])}" r="${num(12 + 50 * easeOut(ring))}" fill="none" stroke="${tone}" stroke-width="4" opacity="${num(1 - ring)}"/>` : ''),
    kick: `${film.session}, ${film.race}`,
    head: !home ? lapTime(own.seconds * mine) : decides ? decides.through ? 'Through' : 'Out' : own.place === 1 ? 'Pole' : `P${own.place}`,
    tone: !home ? '' : fast ? 'good' : decides ? 'bad' : '',
    sub: !home ? decides ? `${own.name} is close to the cut-off. ${rival.name} is the one to beat.` : `${own.name} against ${gap > 0 ? 'the pole time of ' : ''}${rival.name}.`
      : decides ? `${own.name} ${decides.through ? `goes through to ${decides.next}` : `is out in ${film.session}`}, ${difference}.` : `${own.name} ${own.place === 1 ? 'takes pole' : `is P${own.place}`}, ${difference}.`,
    facts: [{ label: against, value: lapTime(rival.seconds) }, { label: `${surname(own.name)}'s lap`, value: home ? lapTime(own.seconds) : '–' }, { label: 'Place', value: home ? `P${own.place}` : '–' }],
  };
}
