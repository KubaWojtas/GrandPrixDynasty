import { easeInOut, mix, num, ownTint, part, safe, short, type FilmFrame } from './film';

type Team = { name: string; color: string; own: boolean; points: number; /** Points from this race weekend. */ gained: number };
export type TableFilm = { kind: 'table'; round: number; rounds: number; /** The order now. */ teams: Team[] };

export const TABLE_SECONDS = 2.6;
const places = (count: number) => `${count} place${count === 1 ? '' : 's'}`;
const points = (count: number) => `${count} point${count === 1 ? '' : 's'}`;

export function tableFrame(film: TableFilm, t: number): FilmFrame {
  const { teams } = film, old = [...teams].sort((a, b) => b.points - b.gained - a.points + a.gained || a.name.localeCompare(b.name));
  const add = easeInOut(part(t, .2, 1.1)), move = easeInOut(part(t, 1.25, 2.1)), step = Math.min(58, 640 / teams.length), height = step - 8;
  // The own row is drawn last, so it passes over the others.
  const row = (team: Team) => {
    const y = mix(old.indexOf(team), teams.indexOf(team), move), color = safe(team.color), base = height / 2 + 9;
    return `<g transform="translate(60 ${num(y * step)})"><rect x="1" y="1" width="598" height="${num(height)}" rx="10" fill="${team.own ? ownTint(color) : '#121722'}" stroke="${team.own ? color : '#262d39'}" stroke-width="2"/><text x="52" y="${base}" text-anchor="end" font-size="26" fill="#f4f5f7">${Math.round(y) + 1}</text><rect x="68" y="${height / 2 - 12}" width="7" height="24" rx="3" fill="${color}"/><text x="92" y="${base}" font-size="25" fill="#f4f5f7">${safe(short(team.name, 22))}</text>${team.gained ? `<text x="500" y="${base}" text-anchor="end" font-size="24" fill="#4cc38a" opacity="${num(part(t, .1, .3))}">+${team.gained}</text>` : ''}<text x="580" y="${base}" text-anchor="end" font-size="26" fill="#f4f5f7">${Math.round(team.points - team.gained * (1 - add))}</text></g>`;
  };
  const own = teams.find(team => team.own)!, place = teams.indexOf(own) + 1, was = old.indexOf(own) + 1, done = move === 1, near = place > 1 ? teams[place - 2] : teams[1];
  return {
    art: [...teams].sort((a, b) => Number(a.own) - Number(b.own)).map(row).join(''),
    kick: `After round ${film.round} of ${film.rounds}`, head: `P${Math.round(mix(was, place, move))}`, tone: !done || place === was ? '' : place < was ? 'good' : 'bad',
    sub: !done ? `${own.name}, team championship` : place === was ? `${own.name} stays in P${place}.` : `${own.name} goes ${place < was ? 'up' : 'down'} ${places(Math.abs(was - place))}.`,
    facts: [
      { label: 'Points', value: `${Math.round(own.points - own.gained * (1 - add))}` },
      ...(near ? [{ label: `${near.name}, one place ${place > 1 ? 'up' : 'down'}`, value: !done ? '–' : near.points === own.points ? 'Same points' : `${points(Math.abs(near.points - own.points))} ${place > 1 ? 'ahead' : 'behind'}` }] : []),
    ],
  };
}
