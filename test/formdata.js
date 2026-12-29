// node test/formdata.js quick 100 8 1 : random formations with their score against random ones, one JSON line each
import { createGame, applyMove, viewFor } from '../src/engine.js';
import { autoSetup, chooseMove, rngFrom, openSides, LEVELS } from '../src/bot.js';
const [, , mode = 'quick', N = '100', games = '8', seed = '1', secs = '1e9'] = process.argv, L = { ...LEVELS.medium, noise: 2, ms: 1e9 };
const draw = r => { let s; do s = autoSetup(mode, r, ['balanced', 'guard', 'attack', 'decoy'][(r() * 4) | 0]); while (openSides(mode, s) > 1); return s; };
const end = Date.now() + secs * 1000;
// both sides are drawn, so every game gives two samples
for (let g = 0; g < N * games && Date.now() < end; g++) {
  const r = rngFrom(seed * 1e6 + g), A = draw(r), B = draw(r), s = createGame({ mode, setupA: A, setupB: B });
  while (!s.winner) applyMove(s, await chooseMove(viewFor(s, s.turn), { level: L, rng: r }));
  console.log(JSON.stringify([A, B, s.winner === 'A' ? 1 : s.winner === 'B' ? 0 : 0.5]));
}
