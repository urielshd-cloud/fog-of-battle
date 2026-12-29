// Screens and input. Rules live in engine.js, computer players in bot.js, drawings in art.js.
import { KINDS, ORDER, MODES, createGame, legalMoves, reach, applyMove, viewFor, homeCells, validSetup, boardMap, resign, armyOf } from './engine.js';
import { chooseMove, safeSetup, openSides, botSetup, layoutOf, rngFrom } from './bot.js';
import { tile, card, panel, icon, boardArt, poster, TEAM, CELL_H } from './art.js';
import { DRILLS, drillState } from './drills.js';
import { pack, unpack } from './transfer.js';
import { NAME, TAGLINE, VERSION } from './about.js';

const $ = (q, el = document) => el.querySelector(q);
const app = $('#app'), dlg = $('#dlg'), duel = $('#duel');
const KEY = 'fog-of-battle-v1', LEVEL = { easy: 'טירון', medium: 'ותיק', skilled: 'קצין', hard: 'אסטרטג' }; // skilled: working name
const ROLE = {
  commander: 'החזק בצבא. רק סוכנת שתוקפת אותו ראשונה יכולה להפיל אותו.', chief: 'שני בכוחו רק למצביא.', cuirassier: 'פרש כבד לפריצת קווים.', hussar: 'פרש קל וחזק.',
  grenadier: 'חייל עילית לקו הקדמי.', gunner: 'כוח ביניים שטוב להגנה.', rifleman: 'חייל רגלים פשוט.', sapper: 'היחיד שמנטרל חביות אבק שריפה.',
  courier: 'רץ בקו ישר כמה משבצות שרוצים, ויכול לתקוף בסוף הריצה.', agent: 'חלשה מכולם, אבל מנצחת את המצביא כשהיא התוקפת.',
  barrel: 'לא זזה. מפוצצת כל תוקף חוץ מחבלן.', drum: 'לא זז. מי שתופס את תוף היריב מנצח.',
};
let S = { screen: 'home', mode: 'quick', level: 'easy', set: { memory: true, sound: true, tie: false, slow: false, buzz: false, confirm: false }, saved: {}, setup: null, G: null, marks: {}, seed: 1, stats: {} };
let D = null; // the running lesson, never saved
const here = () => MODES[D ? 'drill' : S.mode];
let sel = null, aim = null, busy = false, token = 0, els = {}, drag = null, cursor = 0;

const plain = () => JSON.parse(JSON.stringify(S));
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage may be off */ } window.claude?.hot?.snapshot?.(plain); }
function load(d) {
  if (!d?.screen) { try { d = JSON.parse(localStorage.getItem(KEY)); } catch { d = null; } }
  if (d?.screen) S = { ...S, ...d, set: { ...S.set, ...d.set } };
  if (!S.G && !S.picked && !Object.keys(S.stats).length) S.level = 'easy'; // nothing played or chosen yet
  if (S.G && !S.G.army) S.G.army = armyOf(S.G);
  if (!MODES[S.mode]) S.mode = 'quick';
  if (S.screen === 'drill' || S.screen === 'play' && !S.G || S.screen === 'setup' && !validSetup(S.mode, S.setup)) S.screen = 'home';
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const say = t => { $('#say').textContent = t; };

// sound: short synthesised taps, created on the first touch
let ac = null;
function sound(kind) {
  if (!S.set.sound) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime, note = (f, at, len, type = 'triangle', v = 0.16) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + at); o.frequency.exponentialRampToValueAtTime(Math.max(40, f * 0.6), t + at + len);
      g.gain.setValueAtTime(v, t + at); g.gain.exponentialRampToValueAtTime(0.001, t + at + len); o.connect(g).connect(ac.destination); o.start(t + at); o.stop(t + at + len);
    };
    if (kind === 'move') note(210, 0, 0.08);
    if (kind === 'hit') { note(130, 0, 0.16, 'square', 0.09); note(90, 0.09, 0.2, 'square', 0.09); }
    if (kind === 'boom') { note(80, 0, 0.6, 'sawtooth', 0.2); note(55, 0.05, 0.7, 'square', 0.12); }
    if (kind === 'win') [392, 494, 587, 784].forEach((f, i) => note(f, i * 0.14, 0.4));
    if (kind === 'lose') [330, 262, 196].forEach((f, i) => note(f, i * 0.2, 0.45));
  } catch { /* no audio here */ }
}

const pips = k => `<i class="pips" role="img" aria-label="קושי ${k} מתוך 4">${[1, 2, 3, 4].map(i => `<b class="${i <= k ? 'on' : ''}"></b>`).join('')}</i>`;
const seg = (name, opts, val) => `<div class="seg${opts.length > 3 ? ' four' : ''}">${opts.map(([v, t, s], i) => `<label><input type="radio" name="${name}" id="${name}-${v}" value="${v}" ${v === val ? 'checked' : ''}>${t}${opts.length > 3 ? pips(i + 1) : ''}<small>${s}</small></label>`).join('')}</div>`;

function home() {
  settle();
  const live = S.G && !S.G.winner;
  app.innerHTML = `<div class="home"><div class="pic">${poster()}<div><h1>${NAME}</h1><p>${TAGLINE}</p></div></div>
  <form><fieldset><legend>שדה הקרב</legend>${seg('mode', [['quick', 'קרב מהיר', '8 על 8, 24 כלים'], ['full', 'מערכה מלאה', '10 על 10, 40 כלים']], S.mode)}</fieldset>
  <fieldset><legend>היריב</legend>${seg('level', [['easy', 'טירון', 'שוכח מה ראה'], ['medium', 'ותיק', 'זוכר הכול'], ['skilled', 'קצין', 'מסיק מתנועות'], ['hard', 'אסטרטג', 'מתכנן גם את הסידור']], S.level)}<p id="record" aria-live="polite"></p></fieldset>
  <div class="acts"><button class="go" id="start">לסידור הצבא</button>${live ? '<button type="button" id="resume">להמשך המשחק השמור</button>' : ''}<button type="button" id="drill">${S.lesson ? 'המשך התרגול' : 'תרגול'}</button><button type="button" id="rules">איך משחקים</button><button type="button" id="opts">הגדרות</button><button type="button" id="install" hidden>התקנה למסך הבית</button><button type="button" id="update" hidden>גרסה חדשה מוכנה. לעדכון</button></div></form></div>`;
  paintPwa();
  const record = () => {
    const s = S.stats[S.mode + '-' + S.level];
    $('#record').textContent = `מול ${LEVEL[S.level]} ב${S.mode === 'full' ? 'מערכה מלאה' : 'קרב מהיר'}: ${s ? `${s.A} ניצחונות, ${s.B} הפסדים, ${s.draw} תיקו` : 'עוד לא שיחקתם'}`;
  };
  record();
  $('form').onchange = e => { S[e.target.name] = e.target.value; if (e.target.name === 'level') S.picked = true; save(); record(); };
  $('form').onsubmit = e => {
    e.preventDefault();
    const begin = () => { S.setup = validSetup(S.mode, S.saved[S.mode]) ? [...S.saved[S.mode]] : safeSetup(S.mode); S.G = null; go('setup'); };
    live ? ask('להתחיל משחק חדש?', 'המשחק השמור יימחק.', 'משחק חדש', begin) : begin();
  };
  if (live) $('#resume').onclick = () => go('play');
  $('#rules').onclick = rules; $('#opts').onclick = options; $('#drill').onclick = () => startDrill(S.lesson || 0);
  if (!S.greeted) {
    const first = !S.G && !Object.keys(S.stats).length; S.greeted = true; save();
    if (first) ask('פעם ראשונה כאן?', 'שלושה תרגילים קצרים מלמדים את המשחק תוך כדי משחק. אפשר לדלג בכל שלב ולחזור אליהם מהמסך הזה.', 'לתרגול', () => startDrill(0), 'דילוג');
  }
}

/** Buttons that only the installable build can fill (pwa.js). */
function paintPwa() {
  const w = globalThis.pwa, i = $('#install'), u = $('#update'); if (!i) return;
  i.hidden = !w?.offer; i.onclick = () => w.install();
  u.hidden = !w?.update; u.onclick = () => { save(); w.update(); };
}
addEventListener('pwa', paintPwa);

function go(screen) { token++; D = null; busy = false; sel = aim = null; duel.hidden = true; S.screen = screen; save(); draw(); }
function draw() { els = {}; ({ home, setup, play, drill })[S.screen](); scrollTo(0, 0); }

// board shared by the setup and the game
function boardHtml(extra = '') {
  const { n, blocked } = here();
  return `<div class="frame"><div class="field" style="--n:${n};--ch:${CELL_H / 100}">${boardArt(n, blocked)}<div class="cells" role="group" aria-label="לוח המשחק">${Array.from({ length: n * n }, (_, i) => `<button type="button" data-c="${i}" tabindex="-1"></button>`).join('')}</div><div class="men"></div>${extra}</div></div>`;
}
function wire(tap) {
  const f = $('.field'), { n } = here();
  cursor = n * n - 1 - (n >> 1);
  const spot = e => { const b = f.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * n, (e.clientY - b.top) / b.height * n, b.width / n]; };
  const at = e => { const [x, y] = spot(e).map(Math.floor); return x < 0 || y < 0 || x >= n || y >= n ? -1 : y * n + x; };
  f.onpointerdown = e => {
    if (e.button || busy) return;
    const c = at(e), el = [...$('.men').children].find(m => +m.dataset.c === c && m.dataset.mine && !m.classList.contains('gone'));
    if (c >= 0) focusCell(c, false);
    drag = { c, el, x: e.clientX, y: e.clientY, on: false }; f.setPointerCapture(e.pointerId);
  };
  f.onpointermove = e => {
    if (!drag?.el) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on && Math.hypot(dx, dy) > 9) { drag.on = true; if (sel !== drag.c) { sel = null; tap(drag.c); } drag.el.classList.add('drag'); }
    if (drag.on) drag.el.style.transform = `translate(${dx}px,${dy}px)`;
  };
  const end = e => {
    if (!drag) return; const d = drag; drag = null;
    if (d.on) { d.el.style.transform = ''; d.el.classList.remove('drag'); const c = at(e); if (e.type === 'pointerup' && c >= 0 && c !== d.c && sel === d.c) tap(c, { dropped: true }); }
    else if (e.type === 'pointerup' && d.c >= 0) tap(d.c, { near: e.pointerType === 'touch' && spot(e)[2] < 48 ? spot(e) : null });
  };
  f.onpointerup = end; f.onpointercancel = end;
  f.onkeydown = e => {
    const k = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (k) { e.preventDefault(); const c = cursor + k; if (c >= 0 && c < n * n && (Math.abs(k) === n || ((c / n) | 0) === ((cursor / n) | 0))) focusCell(c, true); }
    else if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); tap(cursor); }
    else if (e.key === 'Escape' && sel !== null && !busy) tap(sel);
  };
  focusCell(cursor, false);
}
function focusCell(c, move) { const b = $('.cells').children; b[cursor].tabIndex = -1; cursor = c; b[c].tabIndex = 0; if (move) b[c].focus(); }
function place(id, cell, html, cls, mine, look) {
  const { n } = here(); let el = els[id];
  if (!el) { el = els[id] = document.createElement('div'); $('.men').append(el); }
  if (el.look !== look) { el.innerHTML = html(); el.look = look; }
  el.className = 'man ' + cls; el.dataset.c = cell; el.dataset.mine = mine ? 1 : '';
  if (cell >= 0) { el.style.left = (cell % n) * 100 / n + '%'; el.style.top = ((cell / n) | 0) * 100 / n + '%'; el.style.zIndex = (cell / n) | 0; }
}
const rankOf = k => KINDS[k].rank || '';
const label = (cell, text) => { const { n } = here(); return `שורה ${((cell / n) | 0) + 1}, טור ${cell % n + 1}: ${text}`; };

function setup() {
  const cells = homeCells(S.mode, 'A');
  app.innerHTML = `<div class="table"><header class="bar"><h2>סידור הצבא</h2><button id="back">לתפריט</button><button id="rules">חוקים</button></header>
  <section class="left"><div class="status me"><i></i><span id="hint"></span></div>${boardHtml('<div class="fog">צבא היריב<br>מסתתר בערפל</div>')}</section>
  <aside class="side"><button class="go" id="fight">לצאת לקרב</button>
  <div class="stack"><h3>סידור מוכן</h3><div class="row"><button data-st="balanced">מאוזן</button><button data-st="attack">התקפי</button><button data-st="guard">הגנתי</button></div><p>כל לחיצה מערבבת סידור חדש.</p></div>
  <div class="stack"><h3>הסידור שלי</h3><div class="two"><button id="keep">שמירה</button><button id="mine">טעינה</button></div><p id="kept"></p></div>
  <div class="stack"><h3>כמה עצות</h3><p>את התוף כדאי להחביא מאחור, עם חביות סביבו. חביות בשורה הקדמית עלולות לחסום את הדרך, ורצים מלפנים עוזרים לגלות מי עומד מולם.</p></div></aside></div>`;
  const paint = () => {
    cells.forEach((c, i) => {
      const k = S.setup[i], b = $('.cells').children[c];
      place('A' + i, c, () => tile(k, 'A', { rank: rankOf(k) }), sel === c ? 'up' : '', true, k);
      b.className = sel === c ? 'sel' : ''; b.setAttribute('aria-label', label(c, KINDS[k].name));
    });
    $('#hint').textContent = sel === null ? (S.setup.indexOf('drum') < MODES[S.mode].n ? 'התוף בשורה הקדמית, קרוב מדי ליריב. כדאי להזיז אותו אחורה.' : openSides(S.mode, S.setup) ? 'לתוף יש צד פתוח. חבית לידו תגן עליו.' : 'בחרו שני כלים כדי להחליף ביניהם, או גררו כלי.') : KINDS[S.setup[cells.indexOf(sel)]].name + ': ' + ROLE[S.setup[cells.indexOf(sel)]];
    $('#mine').disabled = !validSetup(S.mode, S.saved[S.mode]);
  };
  const tap = c => {
    const i = cells.indexOf(c);
    if (i < 0) sel = null; else if (sel === null) sel = c; else if (sel === c) sel = null;
    else { const j = cells.indexOf(sel); [S.setup[i], S.setup[j]] = [S.setup[j], S.setup[i]]; sel = null; sound('move'); save(); }
    paint();
  };
  wire(tap); paint();
  app.querySelectorAll('[data-st]').forEach(b => (b.onclick = () => { S.setup = safeSetup(S.mode, Math.random, b.dataset.st); sel = null; save(); paint(); }));
  $('#keep').onclick = () => { S.saved[S.mode] = [...S.setup]; save(); paint(); $('#kept').textContent = 'הסידור נשמר ויופיע גם במשחק הבא.'; };
  $('#mine').onclick = () => { S.setup = [...S.saved[S.mode]]; sel = null; save(); paint(); };
  $('#back').onclick = () => go('home'); $('#rules').onclick = rules;
  $('#fight').onclick = () => {
    const start = () => {
      S.seed = (Math.random() * 2 ** 31) | 0;
      S.G = createGame({ mode: S.mode, setupA: S.setup, setupB: botSetup(S.mode, rngFrom(S.seed), S.level, S.met?.[S.mode]), tieAttacker: S.set.tie });
      if (S.level === 'hard') { // the strategist does not bring back a layout from recent games
        const seen = ((S.met ||= {})[S.mode] ||= []); seen.push(layoutOf(S.G.pieces.filter(p => p.side === 'B').map(p => p.kind))); if (seen.length > 30) seen.shift();
      }
      S.botLevel = S.level; S.marks = {}; go('play');
    };
    const { n } = MODES[S.mode], stuck = !createGame({ mode: S.mode, setupA: S.setup, setupB: S.setup }).pieces.some((p, i) => i < n && !KINDS[p.kind].still && !MODES[S.mode].blocked.includes(p.cell - n));
    if (stuck) ask('אין אף כלי שיכול לזוז', 'השורה הקדמית חסומה כולה. צריך להעביר אליה כלי שזז.', null); else start();
  };
}

const roster = (v, side) => { // what is still standing, from public losses only
  const left = { ...v.army };
  for (const p of v.pieces) if (p.side === side && p.cell < 0) left[p.kind]--;
  return `<div class="roster" style="--rim:${TEAM[side].rim}">${ORDER.map(k => `<div class="${left[k] ? '' : 'off'}" title="${KINDS[k].name}" role="img" aria-label="${KINDS[k].name}: ${left[k]}">${tile(k, side, { rank: rankOf(k) })}<b>×${left[k]}</b></div>`).join('')}</div>`;
};
const REASON = { drum: ['התוף של היריב נתפס.', 'היריב תפס את התוף.'], stuck: ['ליריב לא נשאר כלי שיכול לזוז.', 'לא נשאר כלי ירוק שיכול לזוז.'], resign: ['', 'המשחק הסתיים בכניעה.'] };

function play() {
  S.mode = S.G.mode;
  app.innerHTML = `<div class="table"><header class="bar"><h2>${NAME}</h2><button id="back">לתפריט</button><button id="rules">חוקים</button><button id="opts">הגדרות</button></header>
  <section class="left"><div class="status"><i></i><span></span></div>${boardHtml()}<div class="info"></div></section>
  <aside class="side"><div class="two" id="end"></div>${S.mode === 'full' ? '<p class="upright">בלוח המלא נוח יותר להחזיק את הטלפון לאורך.</p>' : ''}<div><h3>צבא היריב שנותר</h3><div id="ro"></div></div><details><summary>הצבא שלי שנותר</summary><div id="rm"></div></details>
  <div><h3>יומן הקרב</h3><ol class="log"></ol></div></aside></div>`;
  wire(tapPlay); paintPlay();
  $('#back').onclick = () => go('home'); $('#rules').onclick = rules; $('#opts').onclick = options;
  if (S.G.winner) { settle(); if (!S.G.shown) summary(); } // also after a reload in the middle of the last battle
  else if (S.G.turn === 'B') botTurn();
}
function paintPlay(msg) {
  const G = S.G, v = viewFor(G, 'A'), last = G.hist[G.turn === 'A' ? 'B' : 'A'].at(-1), moves = sel === null ? [] : legalMoves(v, 'A').filter(m => m.from === sel), btn = $('.cells').children, map = boardMap(v);
  for (const p of v.pieces) {
    const mine = p.side === 'A', known = mine || G.winner || (S.set.memory && p.revealed), k = known ? p.kind : null, mark = !known && p.cell >= 0 ? S.marks[p.id] || '' : '', still = !mine && !known && !p.moved && S.set.memory;
    place(p.id, p.cell, () => tile(k, p.side, { rank: k ? rankOf(k) : '', mark, still, known: mine && p.revealed }), (p.cell < 0 ? 'gone' : '') + (sel === p.cell && p.cell >= 0 ? ' up' : ''), mine, k + mark + still + (mine && p.revealed));
  }
  for (let c = 0; c < btn.length; c++) {
    const p = map[c], m = moves.find(x => x.to === c), known = p && (p.side === 'A' || G.winner || (S.set.memory && p.revealed));
    btn[c].className = (last && (last.from === c || last.to === c) ? 'last ' : '') + (sel === c ? 'sel ' : '') + (m ? (p ? 'hit' : 'to') : '') + (aim === c ? ' aim' : '');
    btn[c].setAttribute('aria-label', label(c, (p ? (p.side === 'A' ? 'שלי, ' : 'יריב, ') + (known ? KINDS[p.kind].name : 'לא ידוע') : MODES[G.mode].blocked.includes(c) ? 'מכשול' : 'ריק') + (m ? ', אפשר לנוע לכאן' : '')));
  }
  const st = $('.status'), mineTurn = G.turn === 'A' && !G.winner, left = MODES[G.mode].quietLimit - G.quiet;
  st.className = 'status' + (mineTurn ? ' me' : '');
  $('span', st).textContent = msg || (G.winner ? (G.winner === 'draw' ? 'תיקו' : G.winner === 'A' ? 'ניצחון!' : 'הפסד') : mineTurn ? (sel === null ? 'תורך. בחרו כלי ירוק.' : KINDS[map[sel].kind].name + (moves.length ? ': לאן זזים?' : KINDS[map[sel].kind].still ? ' לא זז לעולם.' : ' חסום כרגע.')) : `${LEVEL[S.botLevel]} חושב על המהלך...`)
    + (!G.winner && left <= 40 ? ` עוד ${left} מהלכים בלי קרב ויוכרז תיקו.` : '');
  const chosen = sel !== null && map[sel], lastFight = G.log.at(-1);
  $('.info').innerHTML = chosen ? `<b>${KINDS[chosen.kind].name}${rankOf(chosen.kind) ? ', כוח ' + rankOf(chosen.kind) : ''}.</b> ${ROLE[chosen.kind]}` : lastFight ? `<b>הקרב האחרון:</b> ${battleText(lastFight)}` : 'עוד לא היה קרב.';
  $('#ro').innerHTML = roster(v, 'B'); $('#rm').innerHTML = roster(v, 'A');
  $('.log').innerHTML = G.log.slice(-12).reverse().map(e => `<li>${battleText(e)}</li>`).join('') || '<li>עוד לא היה קרב.</li>';
  const end = $('#end');
  if (G.winner) { end.innerHTML = '<button class="go" id="again">משחק נוסף</button><button id="sum">סיכום</button>'; $('#again').onclick = rematch; $('#sum').onclick = summary; }
  end.hidden = !G.winner;
}
function giveUp() {
  const G = S.G;
  ask('להיכנע?', 'המשחק יסתיים והיריב ינצח.', 'כניעה', () => { if (S.G !== G || G.winner) return; token++; busy = false; duel.hidden = true; sel = aim = null; resign(G, 'A'); finish(); });
}
function battleText({ side, battle: { att, def, result } }) {
  const a = `${KINDS[att].name} ${side === 'A' ? 'שלי' : 'של היריב'}`;
  return `${a} מול ${KINDS[def].name}: ` + (def === 'drum' ? 'התוף נתפס' : result === 'tie' ? 'שני הכלים יצאו' : result === 'win' ? 'התקיפה הצליחה' : 'התקיפה נכשלה');
}
function tapPlay(c, { dropped = false, near = null } = {}) {
  const G = S.G; if (busy || G.winner || G.turn !== 'A') return;
  const map = boardMap(G), p = map[c], { n } = MODES[G.mode];
  if (sel !== null) {
    const from = sel, all = legalMoves(G).filter(x => x.from === from);
    let m = all.find(x => x.to === c);
    if (!m && !p && near && !reach(G, map[from], map).includes(c)) { // a finger that just missed: take the only free square right next to it, never an attack
      const close = all.filter(x => Math.max(Math.abs(x.to % n + 0.5 - near[0]), Math.abs(((x.to / n) | 0) + 0.5 - near[1])) < 0.8);
      if (close.length === 1 && !map[close[0].to]) m = close[0];
    }
    if (m) {
      if (S.set.confirm && map[m.to] && aim !== m.to) { aim = m.to; return paintPlay('לחיצה נוספת על אותו כלי תתקוף.'); }
      sel = aim = null; return turn(m);
    }
    if (reach(G, map[from], map).includes(c)) { aim = null; return paintPlay('הכלי כבר הלך וחזר בין שתי המשבצות האלה. בתור הזה צריך מהלך אחר.'); }
  }
  aim = null;
  if (p?.side === 'A') sel = sel === c && !dropped ? null : c;
  else if (p && sel === null && !(S.set.memory && p.revealed)) return markFor(p.id);
  else sel = null;
  paintPlay();
}
/** Applies a move and notes whether the enemy piece in it was still hidden. */
function play1(G, m) {
  const was = new Set(G.pieces.filter(p => p.revealed).map(p => p.id)), ev = applyMove(G, m);
  if (ev.battle) ev.fresh = !was.has(ev.side === 'B' ? ev.id : ev.battle.defId);
  return ev;
}
async function lunge(ev) {
  const { n } = here(), el = els[ev.id], step = Math.abs(ev.to - ev.from) >= n ? Math.sign(ev.to - ev.from) * n : Math.sign(ev.to - ev.from), near = ev.to - step;
  el.style.zIndex = 99; el.style.left = ((near % n) * 0.6 + (ev.to % n) * 0.4) * 100 / n + '%'; el.style.top = (((near / n) | 0) * 0.6 + ((ev.to / n) | 0) * 0.4) * 100 / n + '%';
  await wait(300);
}
async function turn(m) {
  const my = token, G = S.G, ev = play1(G, m);
  busy = true; save();
  if (ev.battle) {
    await lunge(ev); if (my !== token) return;
    await showDuel(ev); if (my !== token) return;
  } else sound('move');
  busy = false;
  if (G.winner) return finish();
  paintPlay();
  if (G.turn === 'B') botTurn();
}
async function botTurn() {
  const my = token, G = S.G; busy = true; paintPlay();
  const t = performance.now(); await wait(60);
  let at = performance.now();
  const m = await chooseMove(viewFor(G, 'B'), { level: S.botLevel, rng: rngFrom(S.seed + G.ply * 7919), pause: () => { if (performance.now() - at < 14) return; return wait(0).then(() => { at = performance.now(); }); } });
  await wait(Math.max(0, 650 - (performance.now() - t)));
  if (my !== token || G !== S.G) return;
  turn(m);
}
const WHY = ev => { const { att, def, result } = ev.battle; return def === 'drum' ? '' : att === 'agent' && def === 'commander' ? 'סוכנת שתוקפת ראשונה מנצחת מצביא.' : att === 'sapper' && def === 'barrel' ? 'רק חבלן מנטרל חבית.' : def === 'barrel' ? 'חבית מפוצצת כל תוקף חוץ מחבלן.' : att === def && result === 'win' ? 'בדרגות שוות התוקף מנצח.' : ''; };
async function showDuel(ev) {
  const { att, def, result } = ev.battle, foe = ev.side === 'A' ? 'B' : 'A', mineWon = (result === 'win') === (ev.side === 'A');
  const head = def === 'drum' ? 'התוף נתפס!' : result === 'tie' ? 'שני הכלים יצאו' : def === 'barrel' ? (result === 'win' ? 'החבית נוטרלה' : 'פיצוץ!') : mineWon ? 'ניצחת בקרב' : 'היריב ניצח בקרב';
  const show = side => { // our piece is always on the right, the attacker carries a label
    const hits = ev.side === side, kind = hits ? att : def, dead = result === 'tie' || (result === 'win') !== hits;
    return `<div class="${side === 'A' ? 'a' : 'b'} ${dead ? 'dead' : ''}"><em class="${hits ? '' : 'off'}">תוקף</em><div class="flip">${card(kind, side, { rank: rankOf(kind) })}${side === 'B' && ev.fresh ? `<i class="coat l">${panel('B', 'l')}</i><i class="coat r">${panel('B', 'r')}</i>` : ''}</div><p>${KINDS[kind].name}</p><small>${side === 'A' ? 'הצבא שלי' : 'היריב'}</small></div>`;
  };
  duel.className = ev.fresh ? 'fresh' : '';
  duel.innerHTML = `<h2>${head}</h2><div class="pair">${show('A')}${show('B')}</div>${WHY(ev) ? `<p class="why">${WHY(ev)}</p>` : ''}<small>לחיצה להמשך</small>`;
  duel.hidden = false; say(`${head}. ${battleText(ev)}`);
  const boom = def === 'barrel' && result === 'lose', bang = () => {
    sound(boom ? 'boom' : 'hit');
    if (S.set.buzz) try { navigator.vibrate?.(boom ? [60, 40, 120] : 40); } catch { /* not here */ }
  };
  const later = ev.fresh ? setTimeout(bang, 550) : bang(); // not before the coat has opened
  await new Promise(done => {
    const go = () => { clearTimeout(t); clearTimeout(later); duel.onclick = null; removeEventListener('keydown', key); done(); }, key = e => { if (['Enter', ' ', 'Escape'].includes(e.key) && !dlg.open) { e.preventDefault(); go(); } };
    const t = S.set.slow || D ? 0 : setTimeout(go, (S.duels = (S.duels || 0) + 1) > 4 ? 1200 : 1700);
    setTimeout(() => { duel.onclick = go; addEventListener('keydown', key); }, 250);
  });
  duel.hidden = true;
}
/** Counts a finished game once, wherever it is noticed first. */
function settle() {
  const G = S.G; if (!G?.winner || G.counted) return;
  const s = (S.stats[G.mode + '-' + (S.botLevel || 'medium')] ||= { A: 0, B: 0, draw: 0 });
  s[G.winner]++; G.counted = true; save();
}
function finish() { settle(); sound(S.G.winner === 'A' ? 'win' : 'lose'); paintPlay(); summary(); }
function summary() {
  const G = S.G, w = G.winner, s = S.stats[G.mode + '-' + S.botLevel] || { A: 0, B: 0, draw: 0 }, tips = G.pieces.filter(p => p.side === 'B' && S.marks[p.id]), hit = tips.filter(p => p.kind === S.marks[p.id]).length, lost = side => G.pieces.filter(p => p.side === side && p.cell < 0).length;
  open(`<div class="win">${tile(w === 'A' ? 'drum' : w === 'B' ? 'barrel' : 'rifleman', w === 'B' ? 'B' : 'A')}<div><h2 id="dlgT">${w === 'A' ? 'ניצחון!' : w === 'B' ? 'הפעם היריב ניצח' : 'תיקו'}</h2><p>${w === 'draw' ? (G.reason === 'quiet' ? 'עברו יותר מדי מהלכים בלי קרב.' : 'לשני הצדדים לא נשאר מהלך.') : REASON[G.reason][w === 'A' ? 0 : 1]}</p></div></div>
  <h3>הקרב במספרים</h3><p>${Math.ceil(G.ply / 2)} תורות. היריב איבד ${lost('B')} כלים והצבא שלי איבד ${lost('A')}.</p>${tips.length ? `<p>ניחושים נכונים: ${hit} מתוך ${tips.length}.</p>` : ''}<p>מול ${LEVEL[S.botLevel]} בלוח הזה: ${s.A} ניצחונות, ${s.B} הפסדים, ${s.draw} תיקו.</p>
  <div class="acts"><button class="go" id="again2">משחק נוסף</button><button data-x>להציץ בלוח הגלוי</button></div>`);
  G.shown = true; save();
  $('#again2').onclick = () => { dlg.close(); rematch(); };
}
function rematch() { if (!validSetup(S.mode, S.setup)) S.setup = safeSetup(S.mode); S.G = null; go('setup'); }

let openedAt = 0;
dlg.addEventListener('click', e => { if (e.isTrusted && performance.now() - openedAt < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
// practice lessons
function startDrill(i) { token++; busy = false; sel = aim = null; duel.hidden = true; S.lesson = i; save(); D = { i, step: 0, G: drillState(i) }; S.screen = 'drill'; draw(); }
function leaveDrill() { go('home'); }
function firstGame() { // never over a saved game
  if (S.G && !S.G.winner) return go('home');
  S.mode = 'quick'; S.level = 'easy'; S.setup = safeSetup('quick'); S.G = null; go('setup');
}
function drill() {
  if (!D) return go('home');
  const L = DRILLS[D.i], last = D.i === DRILLS.length - 1;
  app.innerHTML = `<div class="table drill"><header class="bar"><h2>${D.i + 1} מתוך ${DRILLS.length}: ${L.name}</h2>${last && (!D.done || S.G && !S.G.winner) ? '' : `<button id="next">${D.done ? (last ? 'למשחק ראשון' : 'לתרגיל הבא') : 'דילוג'}</button>`}<button id="back">לבית</button></header>
  <section class="left"><p class="teach" aria-live="polite"></p>${boardHtml()}<div class="star"></div></section></div>`;
  $('#back').onclick = leaveDrill;
  if ($('#next')) $('#next').onclick = () => (last ? firstGame() : startDrill(D.i + 1));
  wire(tapDrill); paintDrill();
}
function paintDrill(hint = '') {
  const G = D.G, L = DRILLS[D.i], st = L.steps[D.step], map = boardMap(G), btn = $('.cells').children;
  const moves = sel === null ? [] : legalMoves({ ...G, winner: null }, 'A').filter(m => m.from === sel && (!st.want || m.to === st.want[1]));
  $('.teach').innerHTML = D.done ? L.done : `${hint ? `<b>${hint}</b> ` : D.step === 0 && L.intro ? L.intro + ' ' : ''}${st.say}`;
  const star = L.star || map[st.want?.[0]]?.kind || D.star; D.star = star;
  $('.star').innerHTML = star ? `${card(star, L.star ? 'B' : 'A', { rank: rankOf(star) })}<p><b>${KINDS[star].name}${rankOf(star) ? ', כוח ' + rankOf(star) : ''}</b><br>${ROLE[star]}</p>` : '';
  for (const p of G.pieces) {
    const mine = p.side === 'A', k = mine || p.revealed ? p.kind : null, still = !mine && !k && !p.moved;
    place(p.id, p.cell, () => tile(k, p.side, { rank: k ? rankOf(k) : '', still }), (p.cell < 0 ? 'gone' : '') + (sel === p.cell && p.cell >= 0 ? ' up' : ''), mine, k + still);
  }
  for (let c = 0; c < btn.length; c++) {
    const p = map[c], m = moves.some(x => x.to === c), point = st.want && !busy && !D.done && (sel === null ? c === st.want[0] : c === st.want[1]);
    btn[c].className = (sel === c ? 'sel ' : '') + (m ? (p ? 'hit' : 'to') : '') + (point ? ' ask' + (hint ? ' nudge' : '') : '');
    btn[c].setAttribute('aria-label', label(c, (p ? (p.side === 'A' ? 'שלי, ' + KINDS[p.kind].name : 'יריב, ' + (p.revealed ? KINDS[p.kind].name : 'לא ידוע')) : 'ריק') + (point ? ', כאן ממשיכים' : '')));
  }
}
async function tapDrill(c) {
  if (busy || !D || D.done) return;
  const my = token, L = DRILLS[D.i], st = L.steps[D.step], G = D.G, p = boardMap(G)[c], ok = !st.want || sel === st.want[0] && c === st.want[1];
  const m = sel !== null && ok && legalMoves(G, 'A').find(x => x.from === sel && x.to === c);
  if (!m) {
    const had = sel; sel = p?.side === 'A' && sel !== c && (!st.want || c === st.want[0]) ? c : null;
    return paintDrill(sel !== null || had === c ? '' : st.want ? 'כמעט. צריך לגעת במקום שמהבהב.' : had === null ? 'קודם בוחרים כלי ירוק.' : 'הכלי הזה לא מגיע לשם.');
  }
  busy = true; sel = null;
  const run = async mv => {
    const ev = play1(G, mv);
    if (ev.battle) { await lunge(ev); if (my !== token) return false; await showDuel(ev); if (my !== token) return false; } else sound('move');
    if (G.reason !== 'drum') G.winner = G.reason = null; // lessons end only by their own plan
    G.turn = 'A'; return true;
  };
  if (!await run(m)) return;
  if (st.reply) {
    paintDrill(); await wait(450); if (my !== token) return;
    G.turn = 'B'; if (!await run({ id: boardMap(G)[st.reply[0]].id, to: st.reply[1] })) return;
  }
  busy = false;
  const won = G.winner === 'A', lost = st.free && !won && !legalMoves(G, 'A').length;
  if (!st.free && D.step + 1 < L.steps.length) { D.step++; return paintDrill(); }
  if (lost) { paintDrill(); return ask('עוד ניסיון', L.fail, 'לנסות שוב', () => startDrill(D.i), 'לבית', leaveDrill); }
  if (st.free && !won) return paintDrill();
  const last = D.i === DRILLS.length - 1, live = S.G && !S.G.winner;
  D.done = true; S.lesson = last ? 0 : D.i + 1; save(); draw(); sound('win');
  ask(last ? 'סיימנו את התרגול' : 'כל הכבוד', L.done, last ? (live ? 'למסך הבית' : 'למשחק ראשון') : 'לתרגיל הבא', () => (last ? firstGame() : startDrill(D.i + 1)), last ? (live ? '' : 'לבית') : 'לעצור כאן', leaveDrill);
}

function open(html) { dlg.onclose = null; openedAt = performance.now(); dlg.innerHTML = html; dlg.querySelectorAll('[data-x]').forEach(b => (b.onclick = () => dlg.close())); if (!dlg.open) dlg.showModal(); const t = $('#dlgT'); t.tabIndex = -1; t.focus(); dlg.scrollTop = 0; }
dlg.onclick = e => { if (e.target === dlg) dlg.close(); };
function ask(title, text, yes, fn, no = 'ביטול', out = null) {
  open(`<h2 id="dlgT">${title}</h2><p>${text}</p><div class="acts">${yes ? `<button class="go" id="yes">${yes}</button>` : ''}${yes && !no ? '' : `<button data-x>${yes ? no : 'הבנתי'}</button>`}</div>`);
  let left = true; // closing in any other way counts as the second button
  if (yes) $('#yes').onclick = () => { left = false; dlg.close(); fn(); };
  dlg.onclose = () => { if (dlg.open) return; dlg.onclose = null; if (left) out?.(); };
}
function markFor(id) {
  open(`<h2 id="dlgT">מי זה לדעתך?</h2><p>הסימון הוא ניחוש אישי ומופיע רק על הלוח שלך.</p><div class="marks" style="margin-top:14px">${ORDER.map(k => `<button data-k="${k}">${icon(k, 'B')}${KINDS[k].name}</button>`).join('')}</div><div class="acts"><button data-k="">ניקוי הסימון</button><button data-x>סגירה</button></div>`);
  dlg.querySelectorAll('[data-k]').forEach(b => (b.onclick = () => { S.marks[id] = b.dataset.k; save(); dlg.close(); paintPlay(); }));
}
function rules() {
  const a = S.screen === 'play' ? S.G.army : MODES[S.mode].army;
  open(`<h2 id="dlgT">איך משחקים</h2><p>המטרה היא למצוא את תוף הגדוד של היריב ולתפוס אותו. כל צד רואה את הדרגות של עצמו בלבד, והיריב מראה רק את גב הכלים.</p>
  <h3>תור</h3><p>בכל תור מזיזים כלי אחד משבצת אחת קדימה, אחורה או הצידה, או תוקפים כלי יריב שעומד צמוד. אין תנועה באלכסון, ואי אפשר לעבור דרך חוות, חורשות וכלים אחרים. אסור להזיז כלי הלוך ושוב בין אותן שתי משבצות שלושה תורים ברצף.</p>
  <h3>קרב</h3><p>בקרב שני הכלים נחשפים והמספר הגבוה מנצח. תוקף שניצח נכנס למשבצת, ומגן שניצח נשאר במקומו. ${(S.screen === 'play' ? S.G.opts.tieAttacker : S.set.tie) ? 'כשהמספרים שווים התוקף מנצח.' : 'כשהמספרים שווים שני הכלים יוצאים.'}</p>
  <h3>הכלים בלוח הזה</h3><div class="who">${ORDER.map(k => `<div>${tile(k, 'A', { rank: rankOf(k) })}<span><b>${KINDS[k].name}${rankOf(k) ? ', כוח ' + rankOf(k) : ''} (${a[k]})</b>${ROLE[k]}</span></div>`).join('')}</div>
  <h3>סיום</h3><p>מנצחים כשתופסים את התוף, או כשליריב לא נשאר מהלך. אם לשני הצדדים אין מהלך, או אם עוברים ${MODES[S.mode].quietLimit / 2} תורות לכל צד בלי קרב, התוצאה תיקו.</p>
  <h3>סימנים על הלוח</h3><p>שלג על כלי אוקר אומר שהוא עוד לא זז, ולכן אולי חבית או תוף. עין על כלי ירוק אומרת שהיריב כבר יודע מי הוא. לחיצה על כלי לא ידוע פותחת סימון של ניחוש.</p><div class="acts"><button class="go" data-x>הבנתי</button></div>`);
}
function options() {
  const o = [['memory', 'עזרת זיכרון', 'כלים שנחשפו נשארים גלויים, ומסומן מי עוד לא זז. בלי העזרה צריך לזכור לבד, כמו על שולחן אמיתי.'], ['sound', 'צלילים', ''], ['slow', 'קרב ממתין ללחיצה', 'חלון הקרב נשאר פתוח עד ללחיצה.'], ['confirm', 'אישור לפני תקיפה', 'תקיפה דורשת לחיצה שנייה על אותו כלי.'], ['buzz', 'רטט בקרב', 'בטלפונים שתומכים בזה.'], ['tie', 'יתרון לתוקף', 'בדרגות שוות התוקף מנצח. נכנס לתוקף במשחק הבא.']];
  open(`<h2 id="dlgT">הגדרות</h2>${o.map(([k, t, s]) => `<label class="opt"><input type="checkbox" id="set-${k}" ${S.set[k] ? 'checked' : ''}><span><b>${t}</b><small>${s}</small></span></label>`).join('')}<div class="acts"><button class="go" data-x>סגירה</button>${S.screen === 'play' && !S.G.winner ? '<button id="quit">כניעה במשחק הזה</button>' : ''}${S.screen === 'home' ? '<button id="carry">העברת נתונים</button>' : ''}</div><p class="ver">גרסה ${VERSION}</p>`);
  if ($('#carry')) $('#carry').onclick = carry;
  if ($('#quit')) $('#quit').onclick = giveUp;
  o.forEach(([k]) => ($('#set-' + k).onchange = e => { S.set[k] = e.target.checked; save(); if (S.screen === 'play' && !busy) paintPlay(); }));
}

/** Copies statistics, settings and the saved game to another address or phone. */
async function carry() {
  open(`<h2 id="dlgT">העברת נתונים</h2><p>הקוד מכיל את המאזן, ההגדרות, הסידור והמשחק השמור. מעתיקים אותו כאן ומדביקים אותו באותו מסך במקום החדש.</p>
  <h3>הקוד שלי</h3><textarea id="mine" readonly dir="ltr" rows="3" aria-label="הקוד שלי"></textarea><div class="acts"><button id="copy">העתקת הקוד</button></div>
  <h3>קוד ממקום אחר</h3><textarea id="other" dir="ltr" rows="3" aria-label="קוד ממקום אחר" autocomplete="off" spellcheck="false"></textarea><p id="carryMsg" aria-live="polite"></p><div class="acts"><button class="go" id="bring">טעינת הקוד</button><button data-x>סגירה</button></div>`);
  const mine = $('#mine'), msg = $('#carryMsg'), other = $('#other');
  try { mine.value = await pack(S); } catch { mine.value = ''; }
  $('#copy').onclick = async () => {
    mine.select(); let ok = false;
    try { await navigator.clipboard.writeText(mine.value); ok = true; } catch { try { ok = document.execCommand('copy'); } catch { /* the text stays selected */ } }
    $('#copy').textContent = ok ? 'הקוד הועתק' : 'הקוד מסומן, אפשר להעתיק אותו';
  };
  $('#bring').onclick = async () => {
    const d = await unpack(other.value);
    if (!d) { msg.textContent = 'הקוד לא שלם או לא מתאים. כדאי להעתיק אותו שוב, מההתחלה ועד הסוף.'; return; }
    const take = () => { S = { ...S, ...d, set: { ...S.set, ...d.set } }; go('home'); };
    Object.keys(S.stats).length || S.G ? ask('להחליף את הנתונים שכאן?', 'המאזן והמשחק השמור במקום הזה יוחלפו באלה שבקוד.', 'להחליף', take) : (dlg.close(), take());
  };
}

const boot = d => { load(d); draw(); };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
