// Computer players. chooseMove receives a view from viewFor(), never the full state:
// hidden kinds are null there. The bot guesses them by sampling armies that fit what it saw.
import { KINDS, ORDER, MODES, homeCells, legalMoves, resolve, other } from './engine.js';
import { WEIGHTS } from './formweights.js';

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// worlds: how many guesses of the hidden army are tried. depth: moves looked ahead. noise: random slips.
// memory: plies until a seen piece is forgotten. infer: read ranks out of enemy moves. hunt: pull towards likely drums.
export const LEVELS = {
  easy:   { worlds: 6,  depth: 1, noise: 8,   memory: 12, ms: 150 },
  medium: { worlds: 8,  depth: 2, noise: 6,   ms: 350 },
  skilled: { worlds: 40, depth: 3, noise: 0.4, infer: 1, hunt: 250, ms: 900 },
  hard:   { worlds: 24, depth: 4, noise: 0.4, infer: 1, learned: 1, rows: 0.7, fuse: 1, hunt: 250, ms: 900 },
};

const VAL = { commander: 100, chief: 80, cuirassier: 60, hussar: 45, grenadier: 32, gunner: 23, rifleman: 15, sapper: 24, courier: 11, agent: 28, barrel: 18, drum: 5000 };

function pick(items, weight, rng) {
  let sum = 0;
  const w = items.map(x => { const v = weight(x); sum += v; return v; });
  let r = rng() * sum;
  for (let i = 0; i < items.length; i++) if ((r -= w[i]) <= 0) return i;
  return items.length - 1;
}

/** A sensible random formation, as kinds in homeCells order. style: balanced | attack | guard | open | decoy.
 *  open leaves the drum lightly covered, decoy builds a false wall around another piece. */
export function autoSetup(mode, rng = Math.random, style = 'balanced') {
  const { n, depth, army } = MODES[mode], out = new Array(n * depth).fill(null);
  const free = () => out.map((k, i) => (k ? -1 : i)).filter(i => i >= 0);
  const put = (kind, weight) => { const f = free(), i = f[pick(f, weight, rng)]; out[i] = kind; return i; };
  const row = i => (i / n) | 0, col = i => i % n;
  const gap = (a, b) => Math.abs(row(a) - row(b)) + Math.abs(col(a) - col(b));
  const flag = put('drum', i => (row(i) === depth - 1 ? 1 : row(i) === depth - 2 ? 0.03 : 0));
  const wall = { guard: 22, attack: 14, open: 3, decoy: 9 }[style] ?? 18;
  const fake = style === 'decoy' ? pick(out.map((_, i) => i), i => (row(i) === depth - 1 ? gap(i, flag) ** 2 : 0), rng) : -9;
  for (let t = 0; t < army.barrel; t++)
    put('barrel', i => (row(i) === 0 || i === fake ? 0 : (gap(i, flag) === 1 ? wall : fake >= 0 && gap(i, fake) === 1 ? 9 : 1) * (row(i) === depth - 1 ? 1.4 : row(i) === 1 && depth > 3 ? 0.35 : 1)));
  const want = { commander: 0.45, chief: 0.35, cuirassier: 0.3, hussar: 0.2, grenadier: 0.25, gunner: 0.3, rifleman: 0.5, sapper: 0.85, courier: 0.35, agent: 0.5 };
  const shift = style === 'balanced' ? (rng() < 0.5 ? -0.1 : 0.1) : style === 'attack' ? -0.1 : style === 'guard' ? 0.1 : 0;
  let lead = -1;
  for (const kind of ['commander', 'chief', 'agent', 'cuirassier', 'sapper', 'hussar', 'grenadier', 'gunner', 'rifleman', 'courier'])
    for (let t = 0; t < army[kind]; t++) {
      const i = put(kind, i => {
        const d = row(i) / (depth - 1) - (want[kind] + (KINDS[kind].rank > 5 ? shift : 0));
        return Math.exp(-d * d * (kind === 'courier' ? 3 : 7)) * (kind === 'agent' && gap(i, lead) < 3 ? 6 : 1) + 1e-6;
      });
      if (kind === 'chief') lead = i;
    }
  return out;
}

/** How many sides of the drum have no barrel. The edges of the board are safe; the side facing the enemy is open. */
export function openSides(mode, kinds) {
  const { n, depth } = MODES[mode], f = kinds.indexOf('drum'), r = (f / n) | 0, c = f % n;
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => r + a < depth && c + b >= 0 && c + b < n && (r + a < 0 || kinds[(r + a) * n + c + b] !== 'barrel')).length;
}
/** Where the drum and the barrels stand, as a short text. */
export const layoutOf = kinds => kinds.map(k => (k === 'drum' ? 'L' : k === 'barrel' ? 'K' : '.')).join('');
/** autoSetup, drawn again until the drum has at most this many open sides. */
export function safeSetup(mode, rng = Math.random, style = 'balanced', most = 0) {
  let s; for (let t = 0; t < 400; t++) { s = autoSetup(mode, rng, style); if (openSides(mode, s) <= most) break; }
  return s;
}

/** How good a formation looks for one side, by the fitted weights. Side B sees the obstacles turned round. */
export function rateSetup(mode, kinds, side = 'A') {
  const { n, depth, blocked } = MODES[mode], w = WEIGHTS[mode];
  let t = 0; const add = k => { t += w[k] ?? 0; };
  kinds.forEach((k, i) => {
    const r = (i / n) | 0, c = side === 'A' ? i % n : n - 1 - i % n;
    add(k + ':' + r);
    if (!r) add(k + (blocked.includes(n * (n - depth - 1) + c) ? ':shut' : ':lane'));
    if (k !== 'drum') return; // its column is left out: a favourite corner would be easy to learn
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const y = r + a, x = i % n + b, q = y >= 0 && y < depth && x >= 0 && x < n ? kinds[y * n + x] : 'barrel';
      if (q !== 'barrel') { add('open'); add('by:' + q); }
    }
  });
  return t;
}

/** A formation for a computer player (side B). Weaker levels take a random one with at most one open side by the drum.
 *  The strategist looks at many, skips layouts met lately (avoid: layoutOf texts) and picks among the best rated.
 *  Now and then it leaves one side open on purpose: the quick board has too few closed layouts to stay unknown. */
export function botSetup(mode, rng = Math.random, level = 'medium', avoid = [], side = 'B') {
  const draw = most => {
    const x = rng(), style = x < 0.4 ? 'balanced' : x < 0.65 ? 'guard' : x < 0.85 ? 'decoy' : x < 0.93 ? 'open' : 'attack';
    return safeSetup(mode, rng, style, most);
  };
  if (level !== 'hard' || !WEIGHTS[mode]) return draw(rng() < (level === 'skilled' ? 0.7 : 0.35) ? 1 : 0); // 0.7 keeps this level clearly under the strategist
  const met = new Set(avoid), gap = rng() < HARD_GAP[mode];
  let best = null, top = -Infinity;
  for (let t = 0, seen = 0; t < 3000 && seen < 100; t++) {
    const s = draw(gap ? 1 : 0), f = s.indexOf('drum'), { n } = MODES[mode];
    // a spare barrel may stand in the front row, which the ordinary setups never do
    if (rng() < 0.3) { const far = s.flatMap((k, i) => (k === 'barrel' && Math.abs(((i / n) | 0) - ((f / n) | 0)) + Math.abs(i % n - f % n) > 1 ? [i] : [])), i = far[(rng() * far.length) | 0], j = (rng() * n) | 0; if (far.length) [s[i], s[j]] = [s[j], s[i]]; }
    if (met.has(layoutOf(s)) || (gap && !openSides(mode, s))) continue;
    const v = rateSetup(mode, s, side) + rng() * 0.4;
    seen++;
    if (v > top) { top = v; best = s; }
  }
  return best || draw(1);
}
const HARD_GAP = { full: 0.05, quick: 0.2, drill: 0 }; // closed setups win about 73% against random ones, open ones 44% (quick board)

/** Replays the public moves and reports what each hidden enemy piece did next to pieces we had already shown.
 *  tell(id, act, ourKind): act is close (stepped next to it), near (to two squares), flee, or idle (let it stand there). */
export function watch(v, me, tell) {
  const foe = other(me), n = MODES[v.mode].n, at = {}, shown = {}, fights = Object.fromEntries(v.log.map(e => [e.ply, e.battle]));
  for (const s of ['A', 'B']) homeCells(v.mode, s).forEach((c, i) => (at[s + i] = c));
  const far = (a, b) => Math.abs(((a / n) | 0) - ((b / n) | 0)) + Math.abs((a % n) - (b % n));
  v.trail.forEach(([id, from, to], ply) => {
    const b = fights[ply];
    if (id[0] === foe) for (const y in shown) if (y[0] === me && at[y] >= 0) {
      const mine = shown[y], was = far(from, at[y]), now = far(to, at[y]);
      if (!b && !shown[id]) {
        if (now < was && now <= 2) tell(id, now === 1 ? 'close' : 'near', mine);
        else if (was === 1 && now > 1 && !KINDS[mine].still) tell(id, 'flee', mine);
      }
      for (const x in at) if (x !== id && x[0] === foe && at[x] >= 0 && !shown[x] && far(at[x], at[y]) === 1) tell(x, 'idle', mine);
    }
    if (far(from, to) > 1) shown[id] = 'courier';
    if (b) {
      shown[id] = b.att; shown[b.defId] = b.def;
      if (b.result !== 'lose') at[b.defId] = -1;
      at[id] = b.result === 'win' ? to : -1;
    } else at[id] = to;
  });
}

// How likely each act is from a piece that would win, tie or lose against ours, next to the likeliest of the three.
// Counted over 144 bot games with test/learn.js. LOOSE is softer, for players who bluff more than bots do.
export const TELLS = { close: { win: 1, tie: 0.28, lose: 0.15 }, near: { win: 1, tie: 0.38, lose: 0.34 }, flee: { win: 0.12, tie: 0.17, lose: 1 }, idle: { win: 0.5, tie: 0.8, lose: 1 } };
export const LOOSE = { close: { win: 1, tie: 0.5, lose: 0.2 }, near: { win: 1, tie: 0.5, lose: 0.55 }, flee: { win: 0.35, tie: 0.35, lose: 1 }, idle: { win: 0.6, tie: 1, lose: 1 } };

const HABIT = {};
/** Where each rank usually starts, by row, from the common formations. 1 is average. */
function habits(mode) {
  if (HABIT[mode]) return HABIT[mode];
  const { n, depth, army } = MODES[mode], rng = rngFrom(77), t = Array.from({ length: depth }, () => ({})), N = 240;
  for (let g = 0; g < N; g++) autoSetup(mode, rng, ['balanced', 'attack', 'guard'][g % 3]).forEach((k, i) => { const o = t[(i / n) | 0]; o[k] = (o[k] || 0) + 1; });
  for (const o of t) for (const k of ORDER) o[k] = Math.max(0.1, (o[k] || 0) * depth / (N * army[k]));
  return (HABIT[mode] = t);
}

/** Weighs every rank for every hidden enemy piece: walking up hints at strength, stepping away at weakness. */
export function readMoves(v, me, k = 1, tells = TELLS) {
  const w = {};
  watch(v, me, (id, act, mine) => {
    const o = (w[id] ||= {});
    for (const kind of ORDER) if (!KINDS[kind].still) o[kind] = Math.max(0.03, Math.min(6, (o[kind] ?? 1) * tells[act][resolve(kind, mine, v.opts.tieAttacker)] ** k));
  });
  return w;
}

/** One guess of every hidden enemy kind that agrees with the view. */
function sampleKinds(v, me, rng, hints) {
  const foe = other(me), { n, depth } = MODES[v.mode], left = { ...v.army }, open = [];
  for (const p of v.pieces) if (p.side === foe) { if (p.kind) left[p.kind]--; else if (p.cell >= 0) open.push(p); }
  const res = {}, back = homeCells(v.mode, foe).slice(-n)[0] / n | 0;
  const deep = p => Math.abs(((p.cell / n) | 0) - back); // 0 = back row
  const near = (a, b) => Math.abs(((a / n) | 0) - ((b / n) | 0)) + Math.abs((a % n) - (b % n)) === 1;
  let still = open.filter(p => !p.moved), flag = -1;
  const take = (kind, w) => { const i = pick(still, w, rng), p = still[i]; res[p.id] = kind; still.splice(i, 1); return p.cell; };
  if (left.drum > 0 && still.length) flag = take('drum', p => [10, 1.2, 0.3, 0.1][Math.min(deep(p), 3)]);
  for (let i = 0; i < left.barrel && still.length; i++)
    take('barrel', p => (near(p.cell, flag) ? 6 : 1) * (deep(p) === depth - 1 ? 0.35 : deep(p) === 0 ? 1.5 : 1));
  const bag = [];
  for (const k of ORDER) if (!KINDS[k].still) for (let i = 0; i < left[k]; i++) bag.push(k);
  const rest = open.filter(p => !res[p.id]);
  for (const k of bag) { // strongest first, each kind goes to a piece that behaved like it
    if (!rest.length) break;
    const i = hints ? pick(rest, p => hints[p.id]?.[k] ?? 1, rng) : (rng() * rest.length) | 0;
    res[rest[i].id] = k; rest.splice(i, 1);
  }
  return res;
}

const DIRS = {};
function dirs(mode) {
  if (DIRS[mode]) return DIRS[mode];
  const { n, blocked } = MODES[mode], t = [];
  for (let i = 0; i < n * n; i++) {
    const rays = [];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const ray = []; let r = ((i / n) | 0) + dr, c = (i % n) + dc;
      while (r >= 0 && c >= 0 && r < n && c < n && !blocked.includes(r * n + c)) { ray.push(r * n + c); r += dr; c += dc; }
      if (ray.length) rays.push(ray);
    }
    t.push(rays);
  }
  return (DIRS[mode] = t);
}

/** Alpha-beta on one guessed world. The last ply, and `extra` plies after it, look only at attacks. */
function makeWorld(v, me, kinds, odds, L) {
  const { extra = 0, caution = 0.75, fuse = 0 } = L;
  const rays = dirs(v.mode), board = new Array(rays.length).fill(null), tieA = v.opts.tieAttacker;
  const ps = [];
  for (const p of v.pieces) if (p.cell >= 0) {
    const kind = p.kind || kinds[p.id], q = { id: p.id, mine: p.side === me, kind, cell: p.cell, still: !!KINDS[kind].still, val: VAL[kind], hid: p.side === me && !p.revealed, odds: p.kind ? null : odds[p.id] };
    ps.push(q); board[p.cell] = q;
  }
  function delta(a, d) { // material change for the attacker's side
    if (fuse && a.mine && d.odds) return (1 - fuse) * real(a, d) + fuse * guess(a, d.odds);
    return real(a, d);
  }
  const memo = new Map();
  function guess(a, o) { // later in the line we still would not know who stands there
    let t = memo.get(o); if (!t) memo.set(o, (t = {}));
    if (!(a.kind in t)) { let e = 0; for (const k in o) { const r = resolve(a.kind, k, tieA), d = Math.min(VAL[k], 900); e += o[k] * (r === 'win' ? d : r === 'lose' ? -a.val : d - a.val); } t[a.kind] = e; }
    return t[a.kind];
  }
  function real(a, d) {
    const r = resolve(a.kind, d.kind, tieA), soft = d.hid && !a.mine ? caution : 1; // the enemy does not know our hidden pieces
    return r === 'win' ? d.val * soft : r === 'lose' ? -a.val : d.val - a.val;
  }
  function moves(mine, attacksOnly) {
    const hit = [], quiet = [];
    for (const p of ps) if (p.mine === mine && p.cell >= 0 && !p.still)
      for (const ray of rays[p.cell]) {
        const len = p.kind === 'courier' ? ray.length : 1;
        for (let i = 0; i < len; i++) {
          const q = board[ray[i]];
          if (q) { if (q.mine !== mine) hit.push([p, ray[i], delta(p, q)]); break; }
          if (!attacksOnly) quiet.push([p, ray[i], 0]);
        }
      }
    hit.sort((a, b) => b[2] - a[2]);
    return hit.concat(quiet);
  }
  function play(p, to, fn) {
    const q = board[to], from = p.cell; let r = 'win';
    if (q) r = resolve(p.kind, q.kind, tieA);
    board[from] = null;
    if (q && r !== 'lose') { q.cell = -1; board[to] = null; }
    if (r === 'win') { p.cell = to; board[to] = p; } else p.cell = -1;
    const out = fn();
    p.cell = from; board[from] = p;
    if (q) { q.cell = to; board[to] = q; } else board[to] = null;
    return out;
  }
  function search(mine, depth, a, b) { // best score for the side to move
    if (depth <= -extra) return 0;
    let best = depth <= 1 ? 0 : -9999;
    for (const [p, to, gain] of moves(mine, depth <= 1)) {
      if (depth <= 1 && gain <= best) break;
      const s = gain > 2000 ? gain : gain - 0.96 * play(p, to, () => search(!mine, depth - 1, (gain - b) / 0.96, (gain - Math.max(a, best)) / 0.96));
      if (s > best) best = s;
      if (best >= b) break;
    }
    return best;
  }
  return (move, depth) => {
    const p = board[move.from], q = board[move.to], gain = q ? real(p, q) : 0;
    if (gain > 2000) return gain;
    return gain - 0.96 * play(p, move.to, () => search(false, depth, -1e6, 1e6));
  };
}

/** How attractive each square is for each of our pieces, from the averaged guesses. */
function pull(v, me, odds, L) {
  const rays = dirs(v.mode), size = rays.length, occ = new Array(size).fill(null);
  for (const p of v.pieces) if (p.cell >= 0) occ[p.cell] = p;
  const home = v.pieces.find(p => p.side === me && p.kind === 'drum');
  const flood = src => {
    const d = new Array(size).fill(99), q = [src]; d[src] = 0;
    for (let h = 0; h < q.length; h++) for (const ray of rays[q[h]]) {
      const t = ray[0], w = occ[t] ? 2 : 1;
      if (d[t] > d[q[h]] + w) { d[t] = d[q[h]] + w; if (!occ[t] || occ[t].side === me) q.push(t); }
    }
    return d;
  };
  const goals = v.pieces.filter(p => p.side !== me && p.cell >= 0).map(q => ({ q, d: flood(q.cell) }));
  const memo = {};
  const worth = (kind, hidden, q) => {
    const key = kind + hidden + q.id;
    if (key in memo) return memo[key];
    let e = 0; const o = odds[q.id];
    for (const k in o) {
      const r = resolve(kind, k, v.opts.tieAttacker), foe = k === 'drum' ? L.hunt ?? 500 : VAL[k];
      e += o[k] * (r === 'win' ? foe : r === 'lose' ? -VAL[kind] : foe - VAL[kind]);
    }
    if (!q.kind) e += 5 + v.quiet * 0.35; // seeing a hidden piece is worth something, more so in a stuck game
    if (hidden) e -= VAL[kind] * 0.1;
    if (home && q.moved) { const n = MODES[v.mode].n, g = Math.abs(((q.cell / n) | 0) - ((home.cell / n) | 0)) + Math.abs(q.cell % n - home.cell % n); if (g < 5) e += e > 0 ? (5 - g) * (L.guard ?? 8) : 0; }
    return (memo[key] = e);
  };
  return (p, cell) => {
    let best = 0;
    for (const { q, d } of goals) { const w = worth(p.kind, !p.revealed, q); if (w > 0) best = Math.max(best, w * (L.fade ?? 0.8) ** d[cell]); }
    return best;
  };
}

/** How unsure we are about a piece, in units of piece value. */
function spread(o) {
  let m = 0, s = 0; const val = k => (k === 'drum' ? 120 : k === 'barrel' ? 40 : VAL[k]);
  for (const k in o) m += o[k] * val(k);
  for (const k in o) s += o[k] * (val(k) - m) ** 2;
  return Math.sqrt(s);
}

/** Returns a legal move for view.viewer, or null. pause() lets the page breathe between guesses. */
export async function chooseMove(view, { level = 'medium', rng = Math.random, pause = null, now = () => performance.now(), ms } = {}) {
  const L = typeof level === 'string' ? LEVELS[level] : level, me = view.viewer, v = structuredClone(view);
  const all = legalMoves(v, me);
  if (!all.length) return null;
  if (L.memory) { // what was seen long ago is gone for good, until it is seen again
    const seen = {};
    v.log.forEach(e => { seen[e.id] = seen[e.battle.defId] = e.ply; });
    v.trail.forEach(([id, a, b], ply) => { const d = Math.abs(b - a); if (d !== 1 && d !== MODES[v.mode].n) seen[id] = ply; });
    for (const p of v.pieces) if (p.side !== me && p.cell >= 0 && p.kind && v.ply - (seen[p.id] ?? -99) > L.memory * (KINDS[p.kind].still ? 3 : 1)) p.kind = null;
  }
  const hints = L.infer ? readMoves(v, me, L.infer, L.learned ? TELLS : LOOSE) : null;
  if (hints && L.rows) {
    const t = habits(v.mode), n = MODES[v.mode].n;
    for (const p of v.pieces) if (p.side !== me && !p.kind && p.cell >= 0) {
      const o = (hints[p.id] ||= {}), h = t[(+p.id.slice(1) / n) | 0];
      for (const k of ORDER) if (!KINDS[k].still) o[k] = (o[k] ?? 1) * h[k] ** L.rows;
    }
  }
  const odds = {}, guesses = Math.max(L.worlds, 80);
  const samples = Array.from({ length: guesses }, () => sampleKinds(v, me, rng, hints));
  for (const p of v.pieces) if (p.side !== me && p.cell >= 0) {
    const o = (odds[p.id] = {});
    if (p.kind) o[p.kind] = 1; else for (const s of samples) o[s[p.id]] = (o[s[p.id]] || 0) + 1 / guesses;
  }
  const sum = new Array(all.length).fill(0), limit = now() + (ms ?? L.ms);
  let done = 0;
  for (let w = 0; w < L.worlds; w++) {
    const score = makeWorld(v, me, samples[w], odds, L);
    all.forEach((m, i) => { sum[i] += Math.max(-(L.fear ?? 900), Math.min(900, score(m, L.depth - 1))); });
    done++;
    if (pause) await pause();
    if (now() > limit && done >= 4) break;
  }
  const at = pull(v, me, odds, L), byId = Object.fromEntries(v.pieces.map(p => [p.id, p]));
  const byCell = Object.fromEntries(v.pieces.filter(p => p.cell >= 0).map(p => [p.cell, p]));
  let best = null, top = -Infinity;
  all.forEach((m, i) => {
    const p = byId[m.id], q = byCell[m.to];
    let s = sum[i] / done;
    if (q) {
      if (!q.kind) s += (L.look ?? 5) + v.quiet * 0.35 + (L.info ? L.info * spread(odds[q.id]) : 0);
      if (!p.revealed) s -= VAL[p.kind] * (L.hide ?? 0.1);
    } else {
      s += (at(p, m.to) - at(p, m.from)) * (L.pull ?? 0.6);
      const back = v.hist[me].filter(h => h.id === m.id && h.from === m.to).length;
      s -= back * 3;
    }
    s += (rng() - 0.5) * 2 * L.noise;
    if (s > top) { top = s; best = m; }
  });
  return best;
}
