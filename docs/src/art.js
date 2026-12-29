// Drop-in replacement for the drawings module: same exports, same arguments, plus card().
// The first artist's portraits stay in portraits.js and are used in the battle window, rules and title.
import { TEAM as OLD, portrait, icon as face, poster as oldPoster } from './portraits.js';
import { ARMY, emblem, body, coat, place, field, fir, farm } from './emblems.js';
const ARMYOF = { A: 'green', B: 'ochre' };
export const TEAM = { A: { ...OLD.A, c: ARMY.green.cloth, rim: '#1f4d3c' }, B: { ...OLD.B, c: ARMY.ochre.cloth, rim: '#7a4d0c' } };
export const EMBLEM = { commander: 10, chief: 9, cuirassier: 'cuirass', hussar: 7, grenadier: 'grenade', gunner: 6, rifleman: 'rifle', sapper: 3, courier: 2, agent: 1, barrel: 'barrel', drum: 'drum' };
const put = (s, x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${s}</g>`;
const svg = (s, cls = '', box = '0 0 100 126') => `<svg class="${cls}" viewBox="${box}" style="overflow:visible" aria-hidden="true">${s}</svg>`;
const number = (n, c, y, size) => `<text x="50" y="${y}" text-anchor="middle" font-family="'Frank Ruhl Libre',serif" font-weight="900" font-size="${size}" fill="${c}">${n}</text>`;
const SNOW = `<path d="M3 20C1 8 8-1 20 0C32-5 40 1 50-1C62-5 70 1 80-1C92-2 99 8 97 20C92 25 88 17 82 17C74 17 73 24 65 21C58 18 54 12 46 15C38 18 36 24 28 21C21 18 18 15 13 19C10 23 6 24 3 20Z" fill="#fff" stroke="#a9bcc4" stroke-width="1.500"/>`;
const EYE = `<circle cx="84" cy="14" r="15" fill="#fff" stroke="#143528" stroke-width="2.500"/><path d="M73 14Q84 4 95 14Q84 24 73 14Z" fill="#143528"/><circle cx="84" cy="14" r="3.600" fill="#fff"/>`;

/** Board piece. kind null: buttoned coat, the same for every rank. still: snow has settled on it. known: the enemy has seen it. */
export function tile(kind, side, { rank = '', mark = '', still = false, known = false } = {}) {
  const a = ARMYOF[side], c = ARMY[a];
  if (!kind) return svg(coat(a) + (still ? SNOW : '') + (mark ? `<path d="M14 40H86V112H14Z" fill="#fffdf6" stroke="#5d3b08" stroke-width="2.500"/>` + put(emblem(EMBLEM[mark], 'ochre'), 21, 47, 0.58) : ''));
  return svg(body(a) + (rank !== '' ? put(emblem(EMBLEM[kind], a), 20, 8, 0.6) + number(rank, c.num, 106, 45) : put(emblem(EMBLEM[kind], a), 12, 16, 0.76)) + (known ? EYE : ''));
}
/** Large card with the character, for the battle window and the summary. */
export function card(kind, side, { rank = '' } = {}) {
  const a = ARMYOF[side], c = ARMY[a];
  return svg(`<rect x="2" y="5" width="96" height="142" rx="5" fill="${c.side}"/><rect x="2" y="1" width="96" height="142" rx="5" fill="${c.cloth}"/><rect x="8" y="7" width="84" height="88" fill="#e6ecec"/><path d="M50 7H92V95H50Z" fill="#d3dee1"/>${put(portrait(kind, side), 11, 17.5, 1.175)}<rect x="8" y="7" width="84" height="88" fill="none" stroke="${c.num}" stroke-width="1.600"/>`
    + (rank !== '' ? put(emblem(EMBLEM[kind], a), 12, 101, 0.36) + `<text x="70" y="131" text-anchor="middle" font-family="'Frank Ruhl Libre',serif" font-weight="900" font-size="38" fill="${c.num}">${rank}</text>` : put(emblem(EMBLEM[kind], a), 32, 101, 0.36)), '', '0 0 100 148');
}
/** One closed coat panel the size of a card: 'l' or 'r' half. Two of them hide a card completely until they fold open. */
export function panel(side, half) {
  const c = ARMY[ARMYOF[side]], b = side === 'A' ? c.m : '#2b2826', bl = side === 'A' ? c.l : '#8d8883';
  const s = `<rect x="2" y="5" width="96" height="142" rx="5" fill="${c.side}"/><rect x="2" y="1" width="96" height="142" rx="5" fill="${c.cloth}"/><path d="M16 46H84L78 132Q50 141 22 132Z" fill="${c.lap}" stroke="${c.lo}" stroke-width="1.500"/><path d="M50 50L8 6H34L50 32L66 6H92Z" fill="${c.lo}"/><path d="M50 45L14 6H33L50 31L67 6H86Z" fill="${c.hi}"/><path d="M33 1H67V6L50 31L33 6Z" fill="${c.side}"/><path d="M50 45V137" stroke="${c.lo}" stroke-width="2.500"/>`
    + [62, 84, 106, 126].map(y => [30, 70].map(x => `<circle cx="${x}" cy="${y + 1}" r="6.200" fill="${c.lo}"/><circle cx="${x}" cy="${y}" r="5.400" fill="${b}"/><circle cx="${x - 1.6}" cy="${y - 1.8}" r="1.900" fill="${bl}"/>`).join('')).join('');
  return svg(s, '', half === 'l' ? '0 0 50 148' : '50 0 50 148').replace('overflow:visible', 'overflow:hidden');
}
export { portrait, face };
/** Flat emblem on its cloth, no number: lists, rosters, guesses. */
export const icon = (kind, side = 'A', cls = 'ico') => svg(body(ARMYOF[side]) + put(emblem(EMBLEM[kind], ARMYOF[side]), 12, 16, 0.76), cls);

/** Snowfield as a period survey map. Cells are 100 x CELL_H units. Two joined blocked cells: a farm. One: a fir copse. */
export const CELL_H = 115;
export function boardArt(n, blocked) {
  const W = n * 100, H = n * CELL_H, seen = new Set(); let s = field(n, n, 100, CELL_H, 11);
  for (const b of blocked) {
    if (seen.has(b)) continue;
    const x = (b % n) * 100, y = ((b / n) | 0) * CELL_H, pair = blocked.includes(b + 1) && b % n < n - 1;
    s += `<rect x="${x}" y="${y}" width="${pair ? 200 : 100}" height="${CELL_H}" fill="#c3d0d5"/>`;
    if (pair) { seen.add(b + 1); s += farm(x + 97, y + 66, 0.88); }
    else s += fir(x + 30, y + 62, 0.62) + fir(x + 72, y + 70, 0.66) + fir(x + 48, y + 104, 0.8);
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`;
}
export const poster = () => oldPoster(tile);
