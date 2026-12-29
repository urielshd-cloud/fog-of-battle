// node test/learn.js quick 60 : plays games, then counts who did what next to a shown piece.
// Prints how much more often each act came from a winning, equal or losing piece than chance would give.
import { createGame, applyMove, viewFor, resolve, KINDS, ORDER } from '../src/engine.js';
import { autoSetup, botSetup, chooseMove, rngFrom, watch, LEVELS } from '../src/bot.js';
const [, , mode = 'quick', N = '60', seed = '9000', a = 'hard', b = 'hard'] = process.argv, seen = {}, base = {};
for (let g = 0; g < +N; g++) {
  const r = rngFrom(+seed + g), s = createGame({ mode, setupA: botSetup(mode, r), setupB: botSetup(mode, r) }), lv = { A: a, B: b };
  while (!s.winner) applyMove(s, await chooseMove(viewFor(s, s.turn), { level: { ...LEVELS[lv[s.turn]], worlds: 8 }, rng: r }));
  const kind = Object.fromEntries(s.pieces.map(p => [p.id, p.kind]));
  const men = ORDER.filter(k => !KINDS[k].still);
  for (const me of ['A', 'B']) watch(viewFor(s, me), me, (id, act, mine) => {
    const k = kind[id]; if (KINDS[k].still) return;
    seen[act] ||= { win: 0, tie: 0, lose: 0 }; base[act] ||= { win: 0, tie: 0, lose: 0 };
    seen[act][resolve(k, mine)]++;
    const all = men.reduce((t, q) => t + s.army[q], 0);
    for (const q of men) base[act][resolve(q, mine)] += s.army[q] / all;
  });
}
console.log(JSON.stringify({ seen, base }));
