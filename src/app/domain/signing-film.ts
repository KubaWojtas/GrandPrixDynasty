import { easeInOut, easeOut, mix, num, part, safe, short, type FilmFrame } from './film';
import { wholeCar } from './stop-film';
import { surname } from './storylines';

export type SigningFilm = { kind: 'signing'; name: string; team: string; color: string; until: number; /** Empty when the team pays him nothing it can show. */ salary: string; /** Who had the seat. */ replaces: string };

export const SIGNING_SECONDS = 4.6;
/** A scribble, the same for every driver: nobody's real signature. */
const INK = Array.from({ length: 121 }, (_, i): [number, number] => { const u = i / 120; return [-120 + 225 * u + 16 * Math.sin(u * 34), -24 * Math.sin(u * 34 + 1.2) * (1 - u * .72) * (u < .16 ? 1.7 : 1) - 6 * Math.sin(u * 7)]; });
const PAPER = 'x="-190" y="-262" width="380" height="524" rx="10"', CAPS = `style="font-family:'Barlow Condensed',sans-serif;font-weight:800`;

export function signingFrame(film: SigningFilm, t: number): FilmFrame {
  const color = safe(film.color), come = easeOut(part(t, 2.6, 3.4)), lift = easeInOut(part(t, 2.35, 2.95)), last = Math.round(easeInOut(part(t, .7, 2)) * 120), [x, y] = INK[last], off = part(t, 2, 2.3), home = t > 3.5;
  const bar = (top: number, width: number) => `<rect x="-150" y="${top}" width="${width}" height="9" rx="4" fill="#c5cbd6"/>`, door = surname(film.name).toUpperCase();
  const row = (top: number, label: string, value: string) => `<text x="-150" y="${top}" font-size="19" fill="#5b6475" style="font-weight:400">${label}</text><text x="150" y="${top}" text-anchor="end" font-size="20" fill="#11151d">${safe(short(value, 21))}</text>`;
  const pen = t > .5 && t < 2.35 ? `<g transform="translate(${num(x + 40 * off)} ${num(y - 60 * off)}) rotate(-38)" opacity="${num(part(t, .5, .7) * (1 - part(t, 2.1, 2.35)))}"><path d="M0 0L16 -7V7Z" fill="#c9d0da"/><rect x="16" y="-8" width="128" height="16" rx="7" fill="#11151d"/><rect x="28" y="-8" width="9" height="16" fill="${color}"/></g>` : '';
  return {
    art: `<defs><clipPath id="filmName"><rect x="108" y="60" width="${num(200 * easeInOut(part(t, 3.35, 4.1)))}" height="100"/></clipPath></defs><g transform="translate(350 ${num(mix(mix(760, 300, easeOut(part(t, 0, .5))), 165, lift))}) rotate(${num(mix(-3, -5, lift))}) scale(${mix(1, .58, lift).toFixed(3)})"><rect ${PAPER} fill="#000" opacity=".35" transform="translate(10 14)"/><rect ${PAPER} fill="#eef0f4"/><rect x="-190" y="-262" width="380" height="14" rx="7" fill="${color}"/>`
      + `<text x="-150" y="-196" font-size="32" fill="#11151d" ${CAPS}">DRIVER CONTRACT</text>${bar(-168, 300)}${bar(-148, 262)}${row(-92, 'Driver', film.name)}${row(-54, 'Seat', 'Race driver')}${row(-16, 'Until', `End of ${film.until}`)}${bar(22, 300)}${bar(42, 210)}<path d="M-150 178H150" stroke="#8b94a3" stroke-width="2"/><text x="-150" y="208" font-size="18" fill="#5b6475" style="font-weight:400">Signature</text>`
      + `<g transform="translate(0 145)"><path d="M${INK.slice(0, last + 1).map(point => point.map(num).join()).join('L')}" fill="none" stroke="#1c3f8f" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>${pen}</g></g>`
      + (come > 0 ? `<g transform="translate(${num(mix(900, 55, come))} 385)">${wholeCar(color)}<g clip-path="url(#filmName)"><text x="208" y="124" text-anchor="middle" font-size="${Math.min(42, Math.round(380 / door.length))}" fill="#fff" stroke="#0b0e13" stroke-width="5" paint-order="stroke" ${CAPS};letter-spacing:2px">${safe(door)}</text></g></g>` : ''),
    kick: 'New driver', head: home ? 'Welcome' : t >= 2 ? 'Signed' : film.name, tone: home ? 'good' : '',
    sub: home ? `${film.name} is a race driver of ${film.team}.` : `Race driver for ${film.team} until the end of ${film.until}.`,
    facts: [{ label: 'Contract', value: `Until ${film.until}` }, ...(film.salary ? [{ label: 'Salary a year', value: film.salary }] : []), ...(film.replaces ? [{ label: 'Takes the seat of', value: surname(film.replaces) }] : [])],
  };
}
