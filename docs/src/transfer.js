// Moves a player's saved data between two addresses as a short text code. Codes come from outside, so nothing in them is trusted.
import { MODES, KINDS, validSetup, viewFor, legalMoves } from './engine.js';
const HEAD = 'FOB1.';
const pipe = async (bytes, t) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(t)).arrayBuffer());

export async function pack(S) {
  const z = await pipe(new TextEncoder().encode(JSON.stringify(S)), new CompressionStream('deflate-raw'));
  let s = ''; for (const b of z) s += String.fromCharCode(b);
  return HEAD + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
}
/** The saved data in a code, or null when it is not a good code. */
export async function unpack(text) {
  try {
    const t = text.replace(/\s/g, ''); if (!t.startsWith(HEAD) || t.length > 400000) return null;
    const z = Uint8Array.from(atob(t.slice(HEAD.length).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    return clean(JSON.parse(new TextDecoder().decode(await pipe(z, new DecompressionStream('deflate-raw')))));
  } catch { return null; }
}

// words and numbers only, so no text from a code can ever become part of the page
const plain = (v, d = 0) => v === null || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && /^[\w.:-]{0,120}$/.test(v)) || (typeof v === 'object' && d < 9 && Object.entries(v).every(([k, x]) => /^[\w:-]{1,40}$/.test(k) && k !== '__proto__' && plain(x, d + 1)));
const count = n => (Number.isSafeInteger(n) && n >= 0 ? n : 0);
const LEVELS = ['easy', 'medium', 'skilled', 'hard'];

export function clean(d) {
  if (!d || typeof d !== 'object' || !plain(d)) return null;
  const o = { screen: 'home', greeted: true, stats: {}, saved: {}, met: {}, marks: {}, set: {}, G: null, setup: null, seed: count(d.seed) || 1, duels: count(d.duels), lesson: Math.min(2, count(d.lesson)), picked: !!d.picked };
  o.mode = d.mode === 'full' ? 'full' : 'quick';
  o.level = LEVELS.includes(d.level) ? d.level : 'easy'; o.botLevel = LEVELS.includes(d.botLevel) ? d.botLevel : 'medium';
  for (const [k, v] of Object.entries(d.set || {})) if (typeof v === 'boolean') o.set[k] = v;
  for (const m of ['quick', 'full']) {
    if (d.saved?.[m] && validSetup(m, d.saved[m])) o.saved[m] = [...d.saved[m]];
    if (Array.isArray(d.met?.[m])) o.met[m] = d.met[m].filter(x => typeof x === 'string').slice(-30);
    for (const l of LEVELS) { const s = d.stats?.[m + '-' + l]; if (s) o.stats[m + '-' + l] = { A: count(s.A), B: count(s.B), draw: count(s.draw) }; }
  }
  try { // an unfinished game comes along only if the engine can really go on with it
    const G = d.G; if (G && ['quick', 'full'].includes(G.mode) && !G.winner && ['A', 'B'].includes(G.turn) && Array.isArray(G.log) && G.pieces.every(p => KINDS[p.kind] && p.cell < MODES[G.mode].n ** 2)) {
      viewFor(G, 'A'); viewFor(G, 'B'); legalMoves(G); o.G = G; o.mode = G.mode;
      for (const [id, k] of Object.entries(d.marks || {})) if (KINDS[k]) o.marks[id] = k;
    }
  } catch { o.G = null; }
  return o;
}
