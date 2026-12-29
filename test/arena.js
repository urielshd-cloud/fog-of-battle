// node test/arena.js hard easy quick 10
import { createGame, applyMove, viewFor } from '../src/engine.js';
import { autoSetup, botSetup, chooseMove, rngFrom, LEVELS } from '../src/bot.js';
// a name starting with old- plays with the bot file named in OLD, to compare with an earlier version
const OLD = process.env.OLD ? await import(process.env.OLD) : null;
const botOf = l => (l.startsWith('old-') ? OLD : { chooseMove, LEVELS });
const [, , x = 'hard', y = 'easy', mode = 'quick', N = '10', seed0 = '0'] = process.argv;
// a level may carry overrides: hard:infer=0,depth=2
const cfg = t => { const [l, o = ''] = t.split(':'), c = { ...botOf(l).LEVELS[l.replace('old-', '')], ms: 1e9 }; for (const kv of o.split(',').filter(Boolean)) { const [k, z] = kv.split('='); c[k] = +z; } return c; };
const STYLES = ['balanced', 'attack', 'guard', 'open', 'decoy'];
const put = (l, mode, r, side) => (cfg(l).setup >= 0 ? autoSetup(mode, r, STYLES[cfg(l).setup]) : (l.startsWith('old-') ? OLD : { botSetup }).botSetup(mode, r, l.replace('old-', '').split(':')[0], [], side));
const tally = { [x]: 0, ['vs ' + y]: 0, draw: 0 }, why = {}; let plies = 0, worst = 0;
for (let g = 0; g < +N; g++) {
  const r = rngFrom(+seed0 + g + 100), swap = g % 2, lv = swap ? { A: y, B: x } : { A: x, B: y };
  const s = createGame({ mode, setupA: put(lv.A, mode, r, 'A'), setupB: put(lv.B, mode, r, 'B') });
  while (!s.winner) { const t = performance.now(), m = await botOf(lv[s.turn]).chooseMove(viewFor(s, s.turn), { level: cfg(lv[s.turn]), rng: r }); worst = Math.max(worst, performance.now() - t); applyMove(s, m); }
  plies += s.ply; why[s.reason] = (why[s.reason] || 0) + 1;
  if (s.winner === 'draw') tally.draw++; else if ((s.winner === 'A') !== !!swap) tally[x]++; else tally['vs ' + y]++;
}
console.log(JSON.stringify({ first: tally[x], second: tally['vs ' + y], draw: tally.draw, ...why, plies, slowest: worst | 0 }));
