// The three practice lessons. Data only: a 5x5 board, fixed enemy replies, nothing here touches a saved game.
// Cells run 0..24 from the top left. want: the only move that continues; reply: what the enemy does after it.
const me = (cell, kind) => ['A', cell, kind], foe = (cell, kind, o = {}) => ['B', cell, kind, o];
export const DRILLS = [
  { name: 'צעד וקרב', intro: 'המטרה: למצוא את התוף של היריב ולתפוס אותו, לפני שהוא מוצא את שלך.', men: [me(22, 'hussar'), me(20, 'gunner'), me(24, 'grenadier'), foe(7, 'rifleman'), foe(15, 'cuirassier'), foe(19, 'grenadier'), foe(2, 'drum')],
    steps: [
      { say: 'זה ההוסאר, כוח 7. נגיעה בו בוחרת אותו, ונגיעה בנקודה האדומה מזיזה אותו משבצת אחת קדימה.', want: [22, 17], reply: [7, 12] },
      { say: 'כלי יריב נעמד מולו. נגיעה בהוסאר ואז בכלי היריב היא תקיפה. שניהם נחשפים, והמספר הגבוה מנצח.', want: [17, 12] },
      { say: 'ניצחון: 7 גבוה מ־4, וההוסאר נכנס למשבצת. עכשיו תקיפה עם התותחן, כוח 5. לא תמיד יודעים מי מחכה.', want: [20, 15] },
      { say: 'הפסד: 5 נמוך מ־8. עכשיו גם היריב לא יכול להסתיר את הקירסיר. נשאר קרב אחד, עם הרימונאי.', want: [24, 19] },
    ], done: 'תיקו: כשהמספרים שווים שני הכלים יוצאים. זה כל הבסיס.' },
  { name: 'הכלים המיוחדים', men: [me(20, 'courier'), me(22, 'sapper'), me(24, 'agent'), foe(0, 'rifleman'), foe(17, 'barrel'), foe(14, 'commander', { revealed: true, moved: true }), foe(2, 'drum')],
    steps: [
      { say: 'הרץ חלש, אבל הוא עובר כמה משבצות פנויות שרוצים בקו ישר. צריך לשלוח אותו עד לכלי היריב בקצה ולתקוף.', want: [20, 0] },
      { say: 'הרץ הפסיד, אבל גילה מי עומד שם. עכשיו החבלן: הוא היחיד שמנטרל חבית אבק שריפה. כל תוקף אחר מתפוצץ.', want: [22, 17], reply: [14, 19] },
      { say: 'המצביא של היריב, כוח 10, התקרב לסוכנת. היא חלשה מכולם, אבל מנצחת אותו כשהיא תוקפת ראשונה.', want: [24, 19] },
    ], done: 'אם המצביא היה תוקף אותה קודם, היא הייתה מפסידה. לכן כדאי להסתיר אותה.' },
  { name: 'מוצאים את התוף', star: 'drum', shuffle: [6, 7, 8], men: [me(20, 'courier'), me(21, 'courier'), me(22, 'hussar'), me(23, 'sapper'), foe(6, 'barrel'), foe(7, 'drum'), foe(8, 'barrel'), foe(9, 'rifleman', { moved: true })],
    steps: [{ say: 'מי שתופס את התוף מנצח. שלג מסמן כלי שעוד לא זז, והתוף אף פעם לא זז, אז הוא אחד מהשלושה. היריב מחכה, וכל דרך לגלות מותרת.', free: true }],
    done: 'התוף נתפס! ככה מנצחים במשחק. במשחק אמיתי היריב זז אחרי כל מהלך שלך.', fail: 'נשארת בלי כלים שיכולים לזוז. חבלן עובר חביות, ורץ זול לבדיקה. ננסה שוב?' },
];

/** A fresh board for one lesson, in the shape the rules engine expects. */
export function drillState(i, rng = Math.random) {
  const d = DRILLS[i], cells = d.shuffle && [...d.shuffle].sort(() => rng() - 0.5);
  const count = { A: 0, B: 0 };
  const pieces = d.men.map(([side, cell, kind, o]) => ({ id: side + count[side]++, side, kind, cell: d.shuffle?.includes(cell) ? cells[d.shuffle.indexOf(cell)] : cell, moved: false, revealed: false, ...o }));
  return { v: 1, mode: 'drill', army: {}, opts: { tieAttacker: false }, pieces, turn: 'A', ply: 0, quiet: 0, hist: { A: [], B: [] }, trail: [], winner: null, reason: null, log: [] };
}
