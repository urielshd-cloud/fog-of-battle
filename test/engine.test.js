import test from 'node:test';
import assert from 'node:assert/strict';
import { MODES, createGame, legalMoves, applyMove, resolve, viewFor, validSetup, boardMap, homeCells, resign } from '../src/engine.js';
import { autoSetup, rngFrom, chooseMove } from '../src/bot.js';

const custom = (pieces, o = {}) => ({ v: 1, mode: 'full', opts: { tieAttacker: false }, turn: 'A', ply: 0, quiet: 0, hist: { A: [], B: [] }, winner: null, reason: null, log: [],
  pieces: pieces.map(([id, kind, cell]) => ({ id, side: id[0], kind, cell, moved: false, revealed: false })), ...o });
const game = (mode, seed) => { const r = rngFrom(seed); return createGame({ mode, setupA: autoSetup(mode, r), setupB: autoSetup(mode, r) }); };

test('armies fill the home rows, obstacles are symmetric and outside them', () => {
  for (const m of ['full', 'quick']) {
    const { n, depth, army, blocked } = MODES[m];
    assert.equal(Object.values(army).reduce((a, b) => a + b), n * depth);
    for (const b of blocked) { assert.ok(blocked.includes(n * n - 1 - b)); assert.ok(b >= n * depth && b < n * (n - depth)); }
    for (const st of ['balanced', 'attack', 'guard']) for (let i = 0; i < 100; i++) {
      const s = autoSetup(m, rngFrom(i), st);
      assert.ok(validSetup(m, s)); assert.ok(!s.slice(0, n).includes('barrel'));
    }
    assert.equal(new Set([...homeCells(m, 'A'), ...homeCells(m, 'B')]).size, 2 * n * depth);
  }
});
test('battle results', () => {
  assert.equal(resolve('hussar', 'gunner'), 'win');
  assert.equal(resolve('gunner', 'hussar'), 'lose');
  assert.equal(resolve('gunner', 'gunner'), 'tie');
  assert.equal(resolve('gunner', 'gunner', true), 'win');
  assert.equal(resolve('agent', 'commander'), 'win');
  assert.equal(resolve('commander', 'agent'), 'win');
  assert.equal(resolve('agent', 'chief'), 'lose');
  assert.equal(resolve('commander', 'barrel'), 'lose');
  assert.equal(resolve('sapper', 'barrel'), 'win');
  assert.equal(resolve('courier', 'drum'), 'win');
});
test('movement: one step, courier slides, obstacles and friends block, barrel and drum stay', () => {
  const s = custom([['A0', 'hussar', 40], ['A1', 'courier', 95], ['A2', 'barrel', 97], ['A3', 'drum', 99], ['B0', 'commander', 5], ['B1', 'drum', 0]]);
  const to = id => legalMoves(s).filter(m => m.id === id).map(m => m.to).sort((a, b) => a - b);
  assert.deepEqual(to('A0'), [30, 50]);             // 41 is an obstacle
  assert.deepEqual(to('A1'), [5, 15, 25, 35, 45, 55, 65, 75, 85, 90, 91, 92, 93, 94, 96]);
  assert.deepEqual(to('A2'), []); assert.deepEqual(to('A3'), []);
  assert.throws(() => applyMove(s, { id: 'A0', to: 41 }));
});
test('a long courier run shows it, a short step does not', () => {
  const base = [['A1', 'courier', 95], ['B0', 'commander', 5], ['B1', 'drum', 0]];
  let s = custom(base); applyMove(s, { id: 'A1', to: 85 });
  assert.equal(viewFor(s, 'B').pieces[0].kind, null);
  s = custom(base); applyMove(s, { id: 'A1', to: 75 });
  assert.equal(viewFor(s, 'B').pieces[0].kind, 'courier');
});
test('defender that wins stays, attacker that wins moves in, tie removes both', () => {
  let s = custom([['A0', 'gunner', 65], ['A1', 'gunner', 99], ['B0', 'hussar', 55], ['B1', 'courier', 0]]);
  applyMove(s, { id: 'A0', to: 55 });
  assert.equal(s.pieces[0].cell, -1); assert.equal(s.pieces[2].cell, 55);
  s = custom([['A0', 'commander', 65], ['B0', 'hussar', 55], ['B1', 'courier', 0]]);
  applyMove(s, { id: 'A0', to: 55 }); assert.equal(s.pieces[0].cell, 55); assert.equal(s.pieces[1].cell, -1);
  s = custom([['A0', 'gunner', 65], ['A1', 'gunner', 99], ['B0', 'gunner', 55], ['B1', 'courier', 0]]);
  applyMove(s, { id: 'A0', to: 55 }); assert.equal(boardMap(s)[55], null); assert.equal(boardMap(s)[65], null);
});
test('third back and forth step is refused', () => {
  const s = custom([['A0', 'hussar', 99], ['B0', 'hussar', 0]]);
  for (const [id, to] of [['A0', 98], ['B0', 1], ['A0', 99], ['B0', 0]]) applyMove(s, { id, to });
  assert.ok(!legalMoves(s).some(m => m.to === 98)); assert.ok(legalMoves(s).some(m => m.to === 89));
});
test('endings: drum, no moves, both stuck, quiet, resign', () => {
  let s = custom([['A0', 'courier', 10], ['B0', 'drum', 0], ['B1', 'gunner', 9]]);
  applyMove(s, { id: 'A0', to: 0 }); assert.equal(s.winner, 'A'); assert.equal(s.reason, 'drum');
  s = custom([['A0', 'commander', 10], ['B0', 'gunner', 0], ['B1', 'drum', 9]]);
  applyMove(s, { id: 'A0', to: 0 }); assert.deepEqual([s.winner, s.reason], ['A', 'stuck']);
  s = custom([['A0', 'gunner', 10], ['B0', 'gunner', 0], ['B1', 'drum', 9], ['A1', 'drum', 99]]);
  applyMove(s, { id: 'A0', to: 0 }); assert.equal(s.winner, 'draw');
  s = custom([['A0', 'gunner', 99], ['B0', 'gunner', 0]], { quiet: 199 });
  applyMove(s, { id: 'A0', to: 98 }); assert.equal(s.reason, 'quiet');
  s = game('quick', 1); resign(s, 'A'); assert.equal(s.winner, 'B');
});
test('a view carries no hidden kind, also in ids and order', () => {
  const s = game('full', 4), v = viewFor(s, 'B');
  assert.ok(v.pieces.filter(p => p.side === 'A').every(p => p.kind === null));
  const t = structuredClone(s), a = t.pieces.filter(p => p.side === 'A'), ks = a.map(p => p.kind).reverse();
  a.forEach((p, i) => (p.kind = ks[i]));
  assert.deepEqual(viewFor(t, 'B'), v);
});
test('the bot plays the same move whatever the hidden pieces really are', async () => {
  for (const level of ['easy', 'medium', 'hard']) {
    const s = game('quick', 8), r = rngFrom(3);
    for (let i = 0; i < 14; i++) { const l = legalMoves(s); applyMove(s, l[(r() * l.length) | 0]); }
    if (s.turn === 'A') { const l = legalMoves(s); applyMove(s, l[0]); }
    const t = structuredClone(s), hid = t.pieces.filter(p => p.side === 'A' && !p.revealed && !p.moved), ks = hid.map(p => p.kind).reverse();
    hid.forEach((p, i) => (p.kind = ks[i]));
    assert.notDeepEqual(t.pieces, s.pieces);
    const go = g => chooseMove(viewFor(g, 'B'), { level, rng: rngFrom(9), ms: 1e9, now: () => 0 });
    assert.deepEqual(await go(s), await go(t));
  }
});
test('moves hint at rank: walking up to a shown hussar speaks against weak pieces', async () => {
  const { readMoves } = await import('../src/bot.js');
  const v = viewFor(game('quick', 2), 'B'); // A0 starts on 40, A7 on 47, B0 on 16
  v.log = [{ ply: 0, id: 'A7', battle: { att: 'courier', def: 'hussar', defId: 'B0', result: 'lose' } }];
  v.trail = [['A7', 47, 16], ['B7', 23, 31], ['A0', 40, 32], ['B7', 31, 23], ['A0', 32, 24]];
  const w = readMoves(v, 'B').A0;
  assert.ok(w.commander > w.rifleman);
});
test('the beginner forgets a seen piece after a while', async () => {
  const s = game('quick', 5), p = s.pieces.find(x => x.side === 'A' && x.kind === 'commander'); p.revealed = true;
  s.turn = 'B'; s.ply = 60; s.log = [{ ply: 2, id: p.id, side: 'A', battle: { att: 'commander', def: 'courier', defId: 'B0', result: 'win' } }];
  const t = structuredClone(s), q = t.pieces.find(x => x.side === 'A' && x.kind === 'hussar' && !x.revealed), r = t.pieces.find(x => x.id === p.id);
  [q.kind, r.kind] = [r.kind, q.kind]; // what it saw long ago no longer matters
  const go = g => chooseMove(viewFor(g, 'B'), { level: 'easy', rng: rngFrom(1), now: () => 0 });
  assert.deepEqual(await go(s), await go(t));
});
test('every lesson can be finished with its own marked moves', async () => {
  const { DRILLS, drillState } = await import('../src/drills.js');
  DRILLS.forEach((d, i) => {
    const s = drillState(i, rngFrom(1));
    const go = (side, [from, to]) => { s.winner = null; s.turn = side; applyMove(s, { id: boardMap(s)[from].id, to }); };
    for (const st of d.steps) { if (st.want) go('A', st.want); if (st.reply) go('B', st.reply); }
    if (d.shuffle) { const b = boardMap(s), drum = d.shuffle.find(c => b[c].kind === 'drum'); assert.ok(d.shuffle.every(c => !b[c].moved)); assert.ok(drum); }
  });
});
test('strategist formations are complete armies, varied, and skip recent layouts', async () => {
  const { botSetup } = await import('../src/bot.js');
  for (const m of ['full', 'quick']) for (let i = 0; i < 200; i++) assert.ok(validSetup(m, botSetup(m, rngFrom(i), 'hard')));
  const { layoutOf, safeSetup, openSides } = await import('../src/bot.js');
  for (const m of ['full', 'quick']) {
    const seen = [], r = rngFrom(5);
    for (let i = 0; i < 30; i++) { const l = layoutOf(botSetup(m, r, 'hard', seen)); assert.ok(!seen.includes(l)); seen.push(l); }
    for (const st of ['balanced', 'attack', 'guard']) for (let i = 0; i < 60; i++) { const s = safeSetup(m, r, st); assert.ok(validSetup(m, s)); assert.equal(openSides(m, s), 0); }
  }
});

test('a drum in the front row always has an open side', async () => {
  const { openSides } = await import('../src/bot.js'), k = new Array(24).fill('courier');
  k[0] = 'drum'; k[1] = k[8] = 'barrel'; assert.equal(openSides('quick', k), 1);
  k.reverse(); assert.equal(openSides('quick', k), 0);
});

test('a transfer code brings everything back, and rejects or cleans bad ones', async () => {
  const { pack, unpack, clean } = await import('../src/transfer.js'), { safeSetup, botSetup, chooseMove } = await import('../src/bot.js');
  const r = rngFrom(3), G = createGame({ mode: 'quick', setupA: safeSetup('quick', r), setupB: botSetup('quick', r, 'hard') });
  for (let i = 0; i < 60 && !G.winner; i++) applyMove(G, await chooseMove(viewFor(G, G.turn), { level: 'easy', rng: r }));
  const S = { screen: 'play', mode: 'quick', level: 'hard', botLevel: 'hard', set: { sound: false }, saved: {}, stats: { 'quick-hard': { A: 3, B: 2, draw: 1 } }, marks: { B1: 'drum' }, seed: 9, G };
  const code = await pack(S), back = await unpack(' ' + code.slice(0, 50) + '\n' + code.slice(50));
  assert.deepEqual(back.stats, S.stats); assert.equal(back.set.sound, false);
  if (!G.winner) { assert.deepEqual(back.G, JSON.parse(JSON.stringify(G))); assert.deepEqual(back.marks, S.marks); }
  for (const bad of ['', 'hello', code.slice(0, -20), 'FOB1.!!!']) assert.equal(await unpack(bad), null);
  assert.equal(clean({ ...S, stats: { 'quick-hard': { A: '<img src=x onerror=1>' } } }), null);
  assert.equal(clean({ ...S, G: { mode: 'quick', turn: 'A', log: [], pieces: [{ kind: 'nope' }] } }).G, null);
});
