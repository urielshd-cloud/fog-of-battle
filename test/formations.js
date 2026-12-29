// node test/formations.js quick 48 : looks for strong formations by playing them against random ones.
// Prints the best as letters in homeCells order. Successive halving, four worker processes.
import { fork } from 'node:child_process';
import { createGame, applyMove, viewFor, ORDER } from '../src/engine.js';
import { autoSetup, botSetup, chooseMove, rngFrom, LEVELS } from '../src/bot.js';
export const CODE = Object.fromEntries(ORDER.map((k, i) => ['ABCDEFGHIJKL'[i], k]));
const letter = Object.fromEntries(Object.entries(CODE).map(([a, k]) => [k, a]));
const play = async (mode, set, seed) => {
  const r = rngFrom(seed), s = createGame({ mode, setupA: seed % 2 ? set : botSetup(mode, r), setupB: seed % 2 ? botSetup(mode, r) : set }), me = seed % 2 ? 'A' : 'B';
  while (!s.winner) applyMove(s, await chooseMove(viewFor(s, s.turn), { level: { ...LEVELS.medium, noise: 2, ms: 1e9 }, rng: r }));
  return s.winner === me ? 1 : s.winner === 'draw' ? 0.5 : 0;
};
if (process.send) process.on('message', async ({ i, mode, set, seeds }) => { let w = 0; for (const x of seeds) w += await play(mode, set, x); process.send({ i, w, n: seeds.length }); });
else {
  const [, , mode = 'quick', N = '48', first = '16', keep = '8', seed = '1'] = process.argv, r = rngFrom(+seed * 31), styles = ['balanced', 'balanced', 'guard', 'attack', 'decoy'];
  let pool = Array.from({ length: +N }, (_, i) => ({ i, set: autoSetup(mode, r, styles[i % 5]), w: 0, n: 0 })), games = +first, from = +seed * 1e5;
  const kids = Array.from({ length: 4 }, () => fork(new URL(import.meta.url).pathname, []));
  const round = () => new Promise(done => {
    const jobs = pool.flatMap(p => Array.from({ length: games / 8 }, (_, b) => ({ i: p.i, mode, set: p.set, seeds: Array.from({ length: 8 }, (_, g) => from + b * 8 + g) })));
    let open = jobs.length;
    const next = k => { const j = jobs.pop(); if (j) k.send(j); };
    for (const k of kids) { k.removeAllListeners('message'); k.on('message', m => { const p = pool.find(x => x.i === m.i); p.w += m.w; p.n += m.n; next(k); if (!--open) done(); }); next(k); }
  });
  for (;;) {
    await round(); from += games; pool.sort((a, b) => b.w / b.n - a.w / a.n);
    console.error(mode, 'left', pool.length, 'best', pool.slice(0, 6).map(p => (p.w / p.n).toFixed(2)).join(' '), 'worst', (pool.at(-1).w / pool.at(-1).n).toFixed(2));
    if (pool.length <= +keep) break;
    pool = pool.slice(0, Math.max(+keep, pool.length >> 1)); games *= 2;
  }
  for (const p of pool) console.log(p.set.map(k => letter[k]).join(''), (p.w / p.n).toFixed(3), p.n, styles[p.i % 5]);
  kids.forEach(k => k.kill());
}
