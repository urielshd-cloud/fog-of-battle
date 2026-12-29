// All drawings of the game, as SVG strings. Light comes from the left:
// sym() draws a left half and mirrors it in a darker tone.
export const TEAM = {
  A: { c: '#2f8a63', d: '#1f6247', rim: '#174a36', edge: '#0f3527', lite: '#57b78c' },
  B: { c: '#e0a12f', d: '#b67a18', rim: '#8f5c10', edge: '#6a430a', lite: '#f5c663' },
};
const sym = (d, a, b) => `<path d="${d}" fill="${a}"/><path d="${d}" fill="${b}" transform="matrix(-1 0 0 1 64 0)"/>`;
const p = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const line = (d, c, w = 1.5) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const GOLD = '#e9bd4e', GOLD2 = '#b98a26', INK = '#2a2320', SKIN = ['#f0c4a0', '#dba67f'], TAN = ['#c98f66', '#ab7450'], WHITE = '#f7f3ea', WHITE2 = '#d9d2c4';

const bust = (t, chest = '') => sym('M32.4 43C23 43 9 45 5 66H32.4Z', t.c, t.d) + chest;
const collar = (a, b) => sym('M32.4 40H24L22.5 48L32.4 50Z', a, b);
const epaul = (a = GOLD, b = GOLD2) => sym('M8 49C10 45 18 44.5 20 47.5C19 51 11 53 7 52.5Z', a, b) + line('M8 52.5v4M11 52.5v4M14 52v4', a, 1.6) + line('M56 52.5v4M53 52.5v4M50 52v4', b, 1.6);
const head = ([a, b], o = {}) => sym('M32.4 17C25 17 21.5 22 21.5 29C21.5 38 27 43 32.4 43Z', a, b) + dot(21.6, 30, 2.4, a) + dot(42.4, 30, 2.4, b)
  + (o.noeyes ? '' : dot(28, 29.5, 1.5, INK) + dot(36.5, 29.5, 1.5, INK) + line('M25.5 26.4q2.5-1.6 4.6-.2M34.4 26.2q2.4-1.4 4.6.2', o.brow || INK, 1.5))
  + line('M32.6 30.5l1.2 3.6h-2.2', b, 1.3) + (o.nomouth ? '' : line('M29.5 38q2.8 1.4 5.4 0', '#8d4a3a', 1.4));
const tache = c => p('M32.2 35.4C29 34.4 25.5 36 22.8 34.6C24 38.6 29.4 39.4 32.2 37.2C35 39.4 40.4 38.6 41.6 34.6C38.9 36 35.4 34.4 32.2 35.4Z', c);
const burns = (a, b) => p('M21.2 24h3.2c-.6 5 0 9 2.4 12.4C22.6 35 21 30 21.2 24Z', a) + p('M42.8 24h-3.2c.6 5 0 9-2.4 12.4C41.4 35 43 30 42.8 24Z', b);
const buttons = [50, 55, 60].map(y => dot(32, y, 1.3, GOLD)).join('');

const PIC = {
  commander: t => bust(t) + sym('M32.4 48L26 46L22 66H32.4Z', WHITE, WHITE2) + collar(GOLD, GOLD2) + epaul()
    + line('M12 57L44 66', '#c9402e', 4.5) + p('M46 53l1.4 3 3.2.3-2.4 2.2.7 3.2-2.9-1.7-2.9 1.7.7-3.2-2.4-2.2 3.2-.3z', GOLD)
    + head(SKIN, { brow: '#8a8078' }) + burns('#d8d2c8', '#b8b0a4')
    + sym('M32.4 3C22 3 16 13 3 20C9 25 20 23.5 32.4 23.5Z', '#3a3338', '#262126') + line('M4 20C17 15 22 5.5 32 5.5S47 15 60 20', GOLD, 1.8)
    + dot(32, 14.5, 4.4, t.lite) + dot(32, 14.5, 2.3, WHITE),
  chief: t => bust(t) + collar('#c9402e', '#9c2c1e') + epaul() + line('M21 50q6 9 11 9t11-9', GOLD, 1.6) + buttons
    + head(SKIN, { noeyes: 1, nomouth: 1 }) + sym('M32.4 12C22 11 17 19 20 30C23 29 22 23 26 20.5C28 19.5 30 20 32.4 20Z', '#e2ddd4', '#bdb6aa')
    + dot(27.4, 29.5, 1.4, INK) + dot(37, 29.5, 1.4, INK) + `<g fill="none" stroke="${GOLD2}" stroke-width="1.5"><circle cx="27.4" cy="29.5" r="3.9"/><circle cx="37" cy="29.5" r="3.9"/><path d="M31.3 29.2h1.8"/></g>` + tache('#d3ccc0')
    + `<g transform="rotate(-24 50 54)"><rect x="37" y="50" width="25" height="8" rx="3" fill="#f3e3bd"/><rect x="47" y="50" width="4" height="8" fill="#c9402e"/><circle cx="60" cy="54" r="3" fill="#cdb27a"/></g>`,
  cuirassier: t => bust(t) + sym('M32.4 46C24 46 17 48 15 54L17 66H32.4Z', '#dfe6ea', '#a3afb7') + line('M20 52q-1 6 1 12', '#fff', 1.8) + dot(19, 50, 1.4, GOLD) + dot(45, 50, 1.4, GOLD) + epaul('#c9402e', '#9c2c1e')
    + p('M40 12C52 14 53 32 48 45C45 41 43 36 42 28Z', '#3a2a24') + head(TAN) + tache('#3a2a24')
    + sym('M32.4 9C22 9 18.5 16 19 25.5H32.4Z', '#e4eaee', '#9dabb4') + p('M18 23.5h28l2 3.6c-9-2.4-23-2.4-32 0z', GOLD)
    + p('M29 2C38-1 50 5 51 19C46 13 41 11 35 11H29.5C27 8 27 4 29 2Z', '#c9402e') + p('M29 9h7v13h-7z', GOLD) + line('M22.4 21c0-4 1.6-7 4-9', '#fff', 1.6),
  hussar: t => bust(t) + [49, 54, 59].map(y => line(`M23 ${y}h18`, GOLD, 1.9) + dot(23, y, 1.4, GOLD) + dot(41, y, 1.4, GOLD) + dot(32, y, 1.6, WHITE)).join('') + p('M44 45c8 0 14 6 16 21H49c1-8-1-15-5-21z', '#7b4d33') + line('M44 45c5 5 6 13 5 21', '#d9b78c', 3)
    + collar(GOLD, GOLD2) + head(SKIN) + tache('#a5542a') + line('M21.6 24v11M42.4 24v11', '#a5542a', 2.6)
    + sym('M32.4 5C24 5 19 8 18.5 23C23 25 28 25 32.4 25Z', '#6b4530', '#4c2f20') + p('M40 6c9 0 12 6 10 15l-5 3c2-8 0-13-5-18z', '#c9402e') + dot(49, 23, 2, GOLD)
    + p('M30 8C27 1 30-3 34-3C37 0 36 5 34 8Z', WHITE) + line('M21 15l3-2M24 20l3-2M36 13l3-2M38 20l3-2', '#8d6248', 1.3),
  grenadier: t => bust(t) + line('M14 48L42 66M50 48L22 66', WHITE, 4) + p('M28 54h8v6h-8z', GOLD) + collar('#c9402e', '#9c2c1e') + epaul('#c9402e', '#9c2c1e')
    + head(TAN) + tache('#2e2420') + sym('M32.4-2C20-3 16.5 8 18 25C22 27 28 26 32.4 26Z', '#3b3230', '#241d1c')
    + p('M23.5 24.5L25.5 13Q32 8 38.5 13L40.5 24.5Q32 22 23.5 24.5Z', GOLD) + p('M32 13.5c3 2.5 3.4 6 0 8c-3.4-2-3-5.5 0-8z', '#c9402e')
    + p('M43 14C40 6 43-1 48-2C51 3 49 11 45 15Z', '#c9402e') + line('M21 10l1-4M20 16l1-3M26 4l2-3', '#5b4e4a', 1.3),
  gunner: t => bust(t) + line('M14 49L40 66', WHITE, 4) + collar('#2b2a33', '#1c1b22') + epaul('#c9402e', '#9c2c1e') + buttons
    + head(SKIN) + burns('#5a3a26', '#472c1c') + p('M25 34q2 3 4 2l-1 3q-3 0-3-5z', '#8d776b', 'opacity=".6"')
    + sym('M32.4 3H18.5L20.5 24H32.4Z', '#40384a', '#2b2533') + p('M18 2.5h28v3.4H18z', GOLD) + p('M20 22.5q12-3 24 0l2 4q-14-3.4-28 0z', INK)
    + line('M26 17l12-7M38 17l-12-7', GOLD, 2.4) + dot(32, 9, 2, GOLD) + p('M30 3q-1-5 2-6q3 1 2 6z', '#c9402e')
    + line('M53 66L55 32', '#8a5a36', 3) + dot(55, 30, 3.2, '#ff7a35') + dot(55, 30, 1.5, '#ffe08a') + line('M55 25c-3-4 3-5 0-9c-2-3 1-5 1-7', '#b9b4ae', 2),
  rifleman: t => line('M51 66L55 18', '#7b4d2f', 4.4) + line('M54 30L56 8', '#aeb8be', 2.2) + bust(t) + line('M14 48L42 66', WHITE, 4) + collar(WHITE, WHITE2) + buttons
    + head(SKIN) + p('M22 24c1 3 1 5 .5 8l-2-1c-.6-3 0-6 1.5-7zM42 24c-1 3-1 5-.5 8l2-1c.6-3 0-6-1.5-7z', '#c98a3b')
    + p('M20 22C18 11 27 6 36 6C45 6 50 13 52 25C49 19 46 17 44 23Z', t.lite) + p('M36 6C45 6 50 13 52 25C49 19 46 17 44 23L38 22C40 15 39 10 36 6Z', t.c) + p('M19.5 19.5q12.5-4 25 0v5.5q-12.5-4-25 0z', t.rim) + line('M20 20q12-3.6 24 0', GOLD, 1.3)
    + p('M50 24h4l1.5 7h-6z', GOLD),
  sapper: t => bust(t) + sym('M32.4 46L22 48L17 66H32.4Z', '#c98a52', '#a56c3a') + line('M21 48l-6-3M43 48l6-3', '#a56c3a', 3)
    + head(TAN, { nomouth: 1 }) + sym('M32.4 34.5C28 33 26 34 22 30C20 42 24 53 32.4 57Z', '#8f3f1d', '#6e2d13') + line('M29.5 38.6q2.8 1.2 5.4 0', '#4a1c0c', 1.6) + line('M27 43l1.5 6M32 44v8M37 43l-1.5 6', '#a9552d', 1.3)
    + sym('M32.4 8C23 8 19 13 19 24H32.4Z', t.lite, t.c) + p('M17.5 19.5q14.5-4 29 0v6q-14.5-4-29 0z', '#5a4034') + dot(32, 14, 2.6, GOLD)
    + line('M52 66V26', '#8a5a36', 3.6) + p('M50 22h5v13h-5C46 38 42 37 40 39C42 32 42 27 40 19C43 22 46 21 50 22Z', '#d5dde2') + p('M40 19c2 8 2 13 0 20l2.5-1.3c1.3-6 1.3-11 0-17.5z', '#fff'),
  courier: t => bust(t) + line('M15 47L44 66', '#8a5a36', 4) + collar(WHITE, WHITE2)
    + p('M24 45q8 6 17 0l3 5q-11 7-22 0z', '#c9402e') + head(SKIN, { nomouth: 1 }) + p('M28.5 37q4 3.6 8 0z', '#fff', 'stroke="#8d4a3a" stroke-width="1.2"') + p('M21 24q-2 8 1 12l2-9zM43 24q2 8-1 12l-2-9z', '#d98b2b')
    + p('M22 21Q22 9 32 9T42 21Z', '#7a5138') + p('M42 21Q42 9 32 9Q37 13 36.5 21Z', '#5d3b27') + `<ellipse cx="32" cy="22" rx="20" ry="4.6" fill="#8d6044"/><path d="M12 22a20 4.6 0 0 0 40 0q-20 4-40 0z" fill="#5d3b27"/>` + line('M22 18.5q10 3 20 0', t.lite, 2.6)
    + p('M41 18C44 8 52 2 60 4C58 12 50 18 41 18Z', WHITE) + line('M42 17.5C47 12 52 8 58 5', WHITE2, 1.3)
    + `<g transform="translate(14 56)"><circle r="6" fill="none" stroke="${GOLD}" stroke-width="3"/><path d="M5-2L14-7V4L6 2Z" fill="${GOLD}"/></g>`,
  agent: t => sym('M32.4 40C20 42 9 48 6 66H32.4Z', '#5a4a78', '#3f3358') + sym('M32.4 4C17 5 12 22 16 45C22 50 28 51 32.4 51Z', '#6d5b90', '#4b3d69') + sym('M32.4 12C22 13 19 24 21 37C24 44 29 46 32.4 46Z', '#2c2340', '#221a33')
    + head(SKIN, { noeyes: 1, nomouth: 1 }) + sym('M32.4 14C24 14 20 20 21 33C23 28 25 23 32.4 20Z', '#6e2f22', '#53211a')
    + p('M20.5 27q5.5-2.5 11.5.8q6-3.3 11.5-.8q.5 7-5 7.2q-4 0-6.5-3.4q-2.5 3.4-6.5 3.4q-5.5-.2-5-7.2z', t.c) + p('M24.5 30.3q3-2 5.5.8q-3 2-5.5-.8zM39.5 30.3q-3-2-5.5.8q3 2 5.5-.8z', WHITE) + dot(27.6, 30.6, 1.1, INK) + dot(36.8, 30.6, 1.1, INK)
    + p('M29 38.5q3.4-1.8 6.8 0q-3.4 2.8-6.8 0z', '#c9402e') + dot(32, 52, 3, GOLD) + dot(32, 52, 1.4, '#c9402e')
    + p('M44 66L52 42L54.5 43L49 66Z', '#dfe6ea') + line('M47 55l6 2', GOLD, 2.4),
  barrel: () => `<ellipse cx="32" cy="60" rx="21" ry="4" fill="#0003"/>` + sym('M32.4 14H17C11 28 11 46 17 60H32.4Z', '#a8683a', '#804a25') + line('M23.5 15C20 30 20 45 23.5 59M40.5 15C44 30 44 45 40.5 59M32 15V59', '#6a3b1c', 1.3)
    + line('M14.5 25H49.5M14.5 49H49.5', '#59616a', 4) + line('M14.5 24H31M14.5 48H31', '#97a2ab', 1.2) + `<ellipse cx="32" cy="14" rx="15.2" ry="4.2" fill="#c98a52"/><ellipse cx="32" cy="14" rx="11.5" ry="2.8" fill="#8d552d"/>`
    + p('M32 30L41 44H23Z', '#f3e3bd') + p('M32 33.5c3 3 3.4 6.5 0 8.5c-3.4-2-3-5.5 0-8.5z', '#c9402e') + line('M34 13C34 5 42 8 44 3', '#e8dcc2', 2) + dot(45, 2, 3.2, '#ff7a35') + dot(45, 2, 1.5, '#ffe08a') + line('M49-1l3-2M50 3h3M42-2l-1-3', '#ffb347', 1.5),
  drum: t => line('M12 4L38 22M52 4L26 22', '#8a5a36', 3.2) + dot(12, 4, 2.8, '#c98a52') + dot(52, 4, 2.8, '#a56c3a') + `<ellipse cx="32" cy="58" rx="24" ry="5" fill="#0003"/>` + sym('M32.4 22H9V54Q18 62 32.4 62Z', t.c, t.d)
    + p('M9 22v6.5q23 9 46 0V22z', '#c9402e') + p('M9 49v6q23 11 46 0v-6q-23 10-46 0z', '#c9402e') + line('M10 28.5L17 53L24 32L32 57L40 32L47 53L54 28.5', WHITE, 1.7)
    + `<ellipse cx="32" cy="21.5" rx="23" ry="7.5" fill="${GOLD}"/><ellipse cx="32" cy="21" rx="20.5" ry="5.8" fill="${WHITE}"/>` + p('M32 36l2.7 5.6 6.1.8-4.5 4.2 1.2 6L32 49.6l-5.5 3 1.2-6-4.5-4.2 6.1-.8z', GOLD),
};
export const portrait = (kind, side) => PIC[kind](TEAM[side]);
export const icon = (kind, side = 'A', cls = 'ico') => `<svg class="${cls}" viewBox="0 -6 64 72" aria-hidden="true">${portrait(kind, side)}</svg>`;

const ARCH = 'M10 112V46C10 20 27 6 50 6S90 20 90 46V112Z', INNER = 'M18 106V47C18 26 32 14 50 14S82 26 82 47V106Z';
/** A standing wooden tile. kind null shows its closed back. rank '' hides the number. */
export function tile(kind, side, { rank = '', mark = '' } = {}) {
  const t = TEAM[side];
  let s = `<path d="${ARCH}" fill="${t.edge}" transform="translate(5 3)"/><path d="${ARCH}" fill="${t.c}"/><path d="M10 112V46C10 20 27 6 50 6C32 9 16 22 16 47V112Z" fill="${t.lite}"/>`;
  if (kind) {
    s += `<path d="${INNER}" fill="#f6eedd"/><path d="M50 14C68 14 82 26 82 47V106H50Z" fill="#e9dcc3"/><g transform="translate(17 32) scale(1.12)">${portrait(kind, side)}</g><path d="M10 100H90V112H10Z" fill="${t.d}"/>`;
    if (rank !== '') s += `<circle cx="23" cy="24" r="21" fill="${t.edge}"/><circle cx="23" cy="24" r="18" fill="${t.rim}"/><text x="23" y="34.5" text-anchor="middle" font-size="${rank > 9 ? 27 : 31}" font-weight="800" fill="#fff" class="num">${rank}</text>`;
  } else {
    s += `<path d="${INNER}" fill="${t.d}"/><path d="M18 106V47C18 26 32 14 50 14V106Z" fill="${t.c}"/><g fill="none" stroke="${t.rim}" stroke-width="2.5" opacity=".55"><path d="M26 104V48C26 32 37 22 50 22S74 32 74 48V104"/></g>`
      + (mark ? `<circle cx="50" cy="62" r="25" fill="#f6eedd"/><g transform="translate(29 42) scale(.65)">${portrait(mark, side)}</g>`
        : `<g transform="translate(50 62)"><g fill="${t.lite}">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<path transform="rotate(${a})" d="M0-24L5-9H-5Z"/>`).join('')}</g><circle r="10.5" fill="${t.rim}"/><circle r="5" fill="${t.lite}"/></g>`)
      + `<path d="M10 100H90V112H10Z" fill="${t.rim}"/>`;
  }
  return `<svg viewBox="0 0 100 118" aria-hidden="true">${s}</svg>`;
}

const rnd = seed => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const spruce = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="4" cy="1" rx="26" ry="7" fill="#7d9a9c" opacity=".55"/><path d="M-3-8h6V2h-6z" fill="#6a4630"/><path d="M0-78L26-6H-26Z" fill="#1f5a4a"/><path d="M0-78L26-6H0Z" fill="#164537"/><path d="M0-78L9-53L2-57L-3-51L-9-53ZM-13-42L-4-36L4-42L13-42L17-30L8-34L0-27L-9-33L-17-30Z" fill="#f4f8f8"/></g>`;
/** Snow field with frozen ponds and spruces, drawn at 100 units a square. */
export function boardArt(n, blocked) {
  const W = n * 100, r = rnd(7); let s = `<rect width="${W}" height="${W}" fill="#dfeaec"/>`;
  for (let i = 0; i < n * n; i++) if ((((i / n) | 0) + i) % 2) s += `<rect x="${(i % n) * 100}" y="${((i / n) | 0) * 100}" width="100" height="100" fill="#c6d9dd"/>`;
  for (let i = 0; i < n * 5; i++) { const x = r() * W, y = r() * W, w = 14 + r() * 26; s += `<path d="M${x} ${y}q${w / 2} ${-w / 4} ${w} 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".7"/>`; }
  for (let i = 0; i < n * 2; i++) { const x = r() * W, y = r() * W; s += `<path d="M${x} ${y}l-5-13M${x + 3} ${y}l1-17M${x + 6} ${y}l7-12" stroke="#93a38c" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`; }
  const seen = new Set();
  for (const b of blocked) if (!seen.has(b)) {
    const x = (b % n) * 100, y = ((b / n) | 0) * 100;
    if (blocked.includes(b + 1) && b % n < n - 1) {
      seen.add(b + 1);
      s += `<g transform="translate(${x} ${y})"><path d="M10 52C6 20 40 6 78 12C110 4 176 2 192 38C202 74 172 96 128 90C92 98 18 98 10 52Z" fill="#fff"/><path d="M17 53C16 27 46 15 80 21C112 13 170 12 183 42C190 70 164 86 126 81C90 88 24 87 17 53Z" fill="#5fa3b8"/><path d="M17 53C16 27 46 15 80 21C112 13 170 12 183 42C150 30 60 34 17 53Z" fill="#4a8ba3"/><path d="M50 62L86 48L104 60L148 44M86 48L92 32M104 60L110 76" stroke="#d6f0f5" stroke-width="3" fill="none" stroke-linejoin="round"/><path d="M36 48l22-8M132 66l26-9" stroke="#a9d8e3" stroke-width="5" stroke-linecap="round"/></g>`;
    } else s += `<g transform="translate(${x} ${y})"><ellipse cx="50" cy="80" rx="46" ry="17" fill="#fff"/>${spruce(29, 78, 0.8)}${spruce(73, 80, 0.72)}${spruce(50, 92, 0.98)}</g>`;
  }
  return `<svg viewBox="0 0 ${W} ${W}" preserveAspectRatio="none" aria-hidden="true">${s}</svg>`;
}

/** Title picture: dawn over a snowy field, two columns facing each other through the fog. */
export function poster(tile) {
  const r = rnd(11), trees = (y, s, f, k) => Array.from({ length: k }, (_, i) => { const x = i * (1200 / k) + r() * 40, h = s * (0.7 + r() * 0.7); return `<path d="M${x} ${y}l${h * 0.28} ${-h}l${h * 0.28} ${h}z" fill="${f}"/>`; }).join('');
  const put = (k, sd, x, y, s, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})">${tile(k, sd).replace(/^<svg[^>]*>/, '').replace('</svg>', '')}</g>`;
  const shade = (x, y, w) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.14}" fill="#5d8f99" opacity=".55"/>`;
  return `<svg viewBox="0 0 1200 640" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#205c6a"/><stop offset=".42" stop-color="#2d7280"/><stop offset=".64" stop-color="#f0b99a"/></linearGradient><linearGradient id="mist" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
<rect width="1200" height="640" fill="url(#sky)"/><circle cx="600" cy="372" r="70" fill="#ffe2bd"/><path d="M0 330C160 250 290 300 420 330S760 260 900 300S1110 260 1200 300V640H0Z" fill="#8fb3b7"/>${trees(372, 74, '#5f8f94', 34)}<path d="M0 368C260 330 500 390 720 366S1060 350 1200 372V640H0Z" fill="#c3d9db"/>${trees(420, 100, '#2f6a68', 9)}
<path d="M560 420l0-54l26-20l26 20v54z" fill="#6a4a3c"/><path d="M586 346l26 20v54h-26z" fill="#523729"/><path d="M552 368l34-28l34 28l-6 6l-28-22l-28 22z" fill="#f4f8f8"/><path d="M586 350L552 306M586 350L630 316M586 350L622 392M586 350L546 388" stroke="#523729" stroke-width="5"/><path d="M552 306l18 4l12 32zM630 316l-4 18l-34 14zM622 392l-18-3l-14-32zM546 388l5-17l30-15z" fill="#f3e3bd"/>
<rect y="330" width="1200" height="130" fill="url(#mist)"/><path d="M0 446C300 400 520 452 700 440S1050 410 1200 440V640H0Z" fill="#eaf2f3"/><path d="M0 560C300 520 700 590 1200 540V640H0Z" fill="#d3e4e6"/>
${shade(465, 528, 66) + shade(350, 566, 110) + shade(120, 578, 100) + shade(757, 528, 66) + shade(880, 566, 110) + shade(1100, 578, 100)}
${put('sapper', 'A', 405, 404, 1.0) + put('commander', 'A', 250, 352, 1.7) + put('hussar', 'A', 30, 384, 1.55)}${put(null, 'B', 697, 404, 1.0) + put(null, 'B', 780, 352, 1.7) + put(null, 'B', 1010, 384, 1.55)}
<rect y="470" width="1200" height="120" fill="url(#mist)" opacity=".5"/></svg>`;
}
