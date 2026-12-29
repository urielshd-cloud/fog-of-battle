// Game rules only. No DOM, no randomness of its own, state is plain JSON,
// so the same file can later run on a server for online play.

export const KINDS = {
  commander:   { rank: 10, name: 'מצביא' },
  chief:  { rank: 9,  name: 'ראש המטה' },
  cuirassier:   { rank: 8,  name: 'קירסיר' },
  hussar:   { rank: 7,  name: 'הוסאר' },
  grenadier:   { rank: 6,  name: 'רימונאי' },
  gunner:    { rank: 5,  name: 'תותחן' },
  rifleman:  { rank: 4,  name: 'רובאי' },
  sapper: { rank: 3,  name: 'חבלן' },
  courier:   { rank: 2,  name: 'רץ' },
  agent:    { rank: 1,  name: 'סוכנת' },
  barrel:  { rank: 0,  name: 'חבית אבק שריפה', still: true },
  drum:  { rank: 0,  name: 'תוף הגדוד', still: true },
};
export const ORDER = Object.keys(KINDS);

export const MODES = {
  full: {
    n: 10, depth: 4, quietLimit: 200,
    blocked: [41, 42, 46, 53, 57, 58],
    army: { commander: 1, chief: 1, cuirassier: 2, hussar: 3, grenadier: 4, gunner: 4, rifleman: 5, sapper: 5, courier: 7, agent: 1, barrel: 6, drum: 1 },
  },
  quick: {
    n: 8, depth: 3, quietLimit: 120,
    blocked: [25, 26, 37, 38],
    army: { commander: 1, chief: 1, cuirassier: 1, hussar: 2, grenadier: 2, gunner: 2, rifleman: 3, sapper: 3, courier: 4, agent: 1, barrel: 3, drum: 1 },
  },
  drill: { n: 5, depth: 1, quietLimit: 1e6, blocked: [], army: {}, practice: true }, // lessons only, see drills.js
};

/** The army a running game started with. Older saves did not store it, and counts may change between versions. */
export function armyOf(s) {
  const a = Object.fromEntries(ORDER.map(k => [k, 0]));
  for (const p of s.pieces) if (p.side === 'A') a[p.kind]++;
  return a;
}

export const other = s => (s === 'A' ? 'B' : 'A');

/** Home cells of a side, front row first. Side A sits at the bottom. */
export function homeCells(mode, side) {
  const { n, depth } = MODES[mode], out = [];
  for (let d = 0; d < depth; d++) {
    const r = side === 'A' ? n - depth + d : depth - 1 - d;
    for (let c = 0; c < n; c++) out.push(r * n + c);
  }
  return out;
}

/** True when the list holds exactly the army of this mode. */
export function validSetup(mode, kinds) {
  const left = { ...MODES[mode].army };
  if (!Array.isArray(kinds) || kinds.length !== homeCells(mode, 'A').length) return false;
  return kinds.every(k => Object.hasOwn(left, k) && left[k]-- > 0);
}

/** setupA / setupB: kinds in homeCells order. Ids follow the cell, so an id says nothing about the kind. */
export function createGame({ mode, setupA, setupB, tieAttacker = false, first = 'A' }) {
  if (!validSetup(mode, setupA) || !validSetup(mode, setupB)) throw new Error('bad setup');
  const mk = (side, kinds) => homeCells(mode, side).map((cell, i) => ({ id: side + i, side, kind: kinds[i], cell, moved: false, revealed: false }));
  return {
    v: 1, mode, army: { ...MODES[mode].army }, opts: { tieAttacker }, pieces: [...mk('A', setupA), ...mk('B', setupB)],
    turn: first, ply: 0, quiet: 0, hist: { A: [], B: [] }, winner: null, reason: null, log: [],
    trail: [], // every move so far as [id, from, to], public to both sides
  };
}

export function boardMap(s) {
  const m = new Array(MODES[s.mode].n ** 2).fill(null);
  for (const p of s.pieces) if (p.cell >= 0) m[p.cell] = p;
  return m;
}

const steps = (cell, n) => {
  const c = cell % n, r = (cell / n) | 0, o = [];
  if (r > 0) o.push(-n);
  if (r < n - 1) o.push(n);
  if (c > 0) o.push(-1);
  if (c < n - 1) o.push(1);
  return o;
};

/** Cells a piece could reach, before the repetition rule. */
export function reach(s, p, map = boardMap(s)) {
  const { n, blocked } = MODES[s.mode], out = [];
  if (p.cell < 0 || !p.kind || KINDS[p.kind].still) return out;
  for (const d of steps(p.cell, n)) {
    let at = p.cell;
    for (;;) {
      if (!steps(at, n).includes(d)) break;
      at += d;
      if (blocked.includes(at)) break;
      const q = map[at];
      if (q) { if (q.side !== p.side) out.push(at); break; }
      out.push(at);
      if (p.kind !== 'courier') break;
    }
  }
  return out;
}

/** A piece may not step A-B, B-A and then A-B again on three turns in a row. */
function repeats(s, p, to, map) {
  if (map[to]) return false;
  const h = s.hist[p.side], a = h[h.length - 1], b = h[h.length - 2];
  return !!(a && b && a.id === p.id && b.id === p.id && a.from === to && a.to === p.cell && b.from === p.cell && b.to === to);
}

/** Works on a full state or on a view, since it needs only the mover's own kinds. */
export function legalMoves(s, side = s.turn) {
  if (s.winner) return [];
  const map = boardMap(s), ok = [], rep = [];
  for (const p of s.pieces) if (p.side === side && p.cell >= 0)
    for (const to of reach(s, p, map)) (repeats(s, p, to, map) ? rep : ok).push({ id: p.id, from: p.cell, to });
  return ok.length ? ok : rep; // never lose only because of the repetition rule
}

/** 'win' | 'lose' | 'tie' from the attacker's side. */
export function resolve(att, def, tieAttacker = false) {
  if (def === 'drum') return 'win';
  if (def === 'barrel') return att === 'sapper' ? 'win' : 'lose';
  if (att === 'agent' && def === 'commander') return 'win';
  const d = KINDS[att].rank - KINDS[def].rank;
  return d > 0 ? 'win' : d < 0 ? 'lose' : tieAttacker ? 'win' : 'tie';
}

/** Applies a legal move in place and returns a public event. */
export function applyMove(s, { id, to }) {
  const mv = legalMoves(s).find(m => m.id === id && m.to === to);
  if (!mv) throw new Error('illegal move');
  const { n, quietLimit } = MODES[s.mode];
  const p = s.pieces.find(x => x.id === id), q = boardMap(s)[to];
  const ev = { ply: s.ply, side: p.side, id, from: mv.from, to };
  const dist = Math.abs(((to / n) | 0) - ((mv.from / n) | 0)) + Math.abs((to % n) - (mv.from % n));
  p.moved = true;
  if (dist > 1) p.revealed = true; // only a courier can do this
  s.quiet++;
  if (q) {
    const result = resolve(p.kind, q.kind, s.opts.tieAttacker);
    ev.battle = { att: p.kind, def: q.kind, defId: q.id, result };
    p.revealed = q.revealed = true;
    s.quiet = 0;
    if (result !== 'lose') q.cell = -1;
    if (result === 'win') p.cell = to; else p.cell = -1;
    s.log.push(ev);
    if (q.kind === 'drum') { s.winner = p.side; s.reason = 'drum'; }
  } else p.cell = to;
  const h = s.hist[p.side];
  h.push({ id, from: mv.from, to });
  if (h.length > 12) h.shift();
  (s.trail ||= []).push([id, mv.from, to]);
  s.ply++;
  s.turn = other(s.turn);
  if (!s.winner) {
    const can = side => legalMoves(s, side).length > 0;
    if (!can(s.turn)) {
      if (can(other(s.turn))) { s.winner = other(s.turn); s.reason = 'stuck'; }
      else { s.winner = 'draw'; s.reason = 'stuck'; }
    } else if (s.quiet >= quietLimit) { s.winner = 'draw'; s.reason = 'quiet'; }
  }
  return ev;
}

export function resign(s, side) { if (!s.winner) { s.winner = other(side); s.reason = 'resign'; } }

/** What one side is allowed to know. Bots and, later, online clients get only this. */
export function viewFor(s, side) {
  return {
    v: s.v, mode: s.mode, army: { ...(s.army || armyOf(s)) }, opts: { ...s.opts }, turn: s.turn, ply: s.ply, quiet: s.quiet,
    winner: s.winner, reason: s.reason, viewer: side,
    hist: { A: s.hist.A.map(h => ({ ...h })), B: s.hist.B.map(h => ({ ...h })) },
    trail: (s.trail || []).map(t => [...t]),
    log: s.log.map(e => ({ ...e, battle: { ...e.battle } })),
    pieces: s.pieces.map(p => ({ ...p, kind: p.side === side || p.revealed || s.winner ? p.kind : null })),
  };
}
