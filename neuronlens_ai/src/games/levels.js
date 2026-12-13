// Level-aware challenge generators. Every game has MAX_LEVEL (10) levels.
const n = (max) => Math.floor(Math.random() * max);
const pick = (items) => items[n(items.length)];
const shuffle = (items) => [...items].sort(() => Math.random() - 0.5);
const uniq = (arr) => [...new Set(arr)];

export const starsFromRatio = (r) => (r >= 1 ? 3 : r >= 0.8 ? 2 : r >= 0.6 ? 1 : 0);

const WORDS = ["planet","window","silver","garden","pencil","bridge","orange","forest","puzzle","camera","rocket","velvet","island","coffee","candle","mirror","thunder","meadow","anchor","lantern","pillow","compass","harbor","marble","saddle","violin","blanket","glacier","pepper","tunnel","feather","ribbon","desert","whistle","lemon","castle","button","engine","jungle","kettle"];

/* ---------- Math ---------- */
function mathRound(level) {
  let q, a;
  if (level <= 2) {
    const x = n(9 + level * 4) + 2, y = n(8) + 1, op = pick(["+", "-"]);
    const hi = Math.max(x, y), lo = Math.min(x, y);
    q = op === "+" ? `${x} + ${y}` : `${hi} − ${lo}`; a = op === "+" ? x + y : hi - lo;
  } else if (level <= 4) {
    const op = pick(["+", "-", "×"]);
    if (op === "×") { const x = n(8) + 2, y = n(8) + 2; q = `${x} × ${y}`; a = x * y; }
    else { const x = n(60) + 25, y = n(15) + 5; q = op === "+" ? `${x} + ${y}` : `${x} − ${y}`; a = op === "+" ? x + y : x - y; }
  } else if (level <= 6) {
    const op = pick(["+", "-", "×", "×"]);
    if (op === "×") { const x = n(10) + 3, y = n(10) + 3; q = `${x} × ${y}`; a = x * y; }
    else { const x = n(150) + 40, y = n(30) + 10; q = op === "+" ? `${x} + ${y}` : `${x} − ${y}`; a = op === "+" ? x + y : x - y; }
  } else if (level <= 8) {
    const x = n(30) + 12, y = n(9) + 2, z = n(9) + 2;
    if (n(2)) { q = `${x} + ${y} × ${z}`; a = x + y * z; } else { q = `(${x} − ${y}) × ${z}`; a = (x - y) * z; }
  } else {
    const kind = n(3);
    if (kind === 0) { const y = n(11) + 3, z = n(12) + 3; q = `${y * z} ÷ ${y} + ${n(40) + 10}`; const add = Number(q.split("+")[1]); a = z + add; }
    else if (kind === 1) { const x = n(40) + 15, y = n(9) + 3, z = n(9) + 3, w = n(30) + 5; q = `${x} × ${y} − ${z} × ${w}`; a = x * y - z * w; }
    else { const x = n(12) + 12, y = n(9) + 4; q = `${x} × ${y} + ${x}`; a = x * y + x; }
  }
  return { prompt: q, answer: String(a) };
}

/* ---------- Pattern ---------- */
const PATTERNS = {
  arith: () => { const s = n(8) + 1, d = n(4) + 2; return Array.from({ length: 5 }, (_, i) => s + i * d); },
  arithBig: () => { const s = n(40) + 10, d = n(9) + 5; const dir = n(2) ? 1 : -1; return Array.from({ length: 5 }, (_, i) => s + 50 + dir * i * d); },
  geo: () => { const s = n(3) + 1, r = pick([2, 3]); return Array.from({ length: 5 }, (_, i) => s * r ** i); },
  altStep: () => { const s = n(8) + 1, a = n(3) + 1, b = n(4) + 4; const out = [s]; for (let i = 0; i < 4; i++) out.push(out[i] + (i % 2 ? b : a)); return out; },
  squares: () => { const o = n(4) + 1; return Array.from({ length: 5 }, (_, i) => (i + o) ** 2); },
  tri: () => { const o = n(3) + 1; return Array.from({ length: 5 }, (_, i) => ((i + o) * (i + o + 1)) / 2); },
  fib: () => { const a = n(3) + 1, b = n(4) + 2; const out = [a, b]; for (let i = 2; i < 5; i++) out.push(out[i - 1] + out[i - 2]); return out; },
  growing: () => { const s = n(6) + 1; const out = [s]; for (let i = 0; i < 4; i++) out.push(out[i] + i + 2); return out; },
  mulAdd: () => { const s = n(3) + 1; const out = [s]; for (let i = 0; i < 4; i++) out.push(i % 2 ? out[i] + 1 : out[i] * 2); return out; },
  cubes: () => { const o = n(2) + 1; return Array.from({ length: 5 }, (_, i) => (i + o) ** 3); },
};
const patternPool = (l) => (l <= 2 ? ["arith"] : l <= 4 ? ["arith", "arithBig"] : l <= 6 ? ["geo", "altStep", "arithBig"] : l <= 8 ? ["squares", "tri", "fib", "growing"] : ["mulAdd", "cubes", "fib", "tri", "growing"]);
function patternRound(level) {
  const seq = PATTERNS[pick(patternPool(level))]();
  const answer = seq[4], shown = seq.slice(0, 4);
  const near = [answer + 1, answer - 1, answer + 2, answer - 2, answer + 3, answer + (seq[4] - seq[3]) , Math.round(answer * 1.1)].filter((v) => v !== answer && v > 0);
  const choices = shuffle([answer, ...shuffle(uniq(near)).slice(0, 3)]).map(String);
  return { prompt: `${shown.join("  ·  ")}  ·  ?`, answer: String(answer), choices };
}

/* ---------- Spatial ---------- */
function spatialRound(level) {
  const angle = pick(level <= 3 ? [90, 180] : [90, 180, 270]);
  const refRot = level >= 6 ? pick([0, 90, 180, 270]) : 0;
  const target = (refRot + angle) % 360;
  const total = level <= 3 ? 3 : level <= 6 ? 4 : 5;
  const opts = [{ rot: target, flip: false }];
  const pool = [];
  [0, 90, 180, 270].forEach((r) => { if (r !== target) pool.push({ rot: r, flip: false }); });
  if (level >= 4) [0, 90, 180, 270].forEach((r) => pool.push({ rot: r, flip: true }));
  if (level >= 7) pool.push({ rot: target, flip: true }, { rot: target, flip: true });
  const mirrored = pool.filter((p) => p.flip);
  const plain = pool.filter((p) => !p.flip);
  // At higher levels favour mirror-image distractors, which are the hardest to rule out.
  const ordered = level >= 7 ? [...shuffle(mirrored), ...shuffle(plain)] : level >= 4 ? [...shuffle(mirrored).slice(0, 1), ...shuffle(plain), ...shuffle(mirrored)] : shuffle(plain);
  for (const o of ordered) { if (opts.length >= total) break; if (!opts.some((x) => x.rot === o.rot && x.flip === o.flip)) opts.push(o); }
  const choices = shuffle(opts).map((o) => ({ ...o, id: `${o.rot}${o.flip ? "f" : ""}` }));
  return { refRot, angle, answer: `${target}`, choices };
}

/* ---------- Stroop ---------- */
const STROOP = [
  { name: "RED", value: "#ff626f" }, { name: "BLUE", value: "#69a9ff" }, { name: "GREEN", value: "#57d6a0" },
  { name: "YELLOW", value: "#ffd36a" }, { name: "PURPLE", value: "#b98cff" }, { name: "ORANGE", value: "#ff9a52" },
];
function stroopRound(level, i) {
  const colors = STROOP.slice(0, level <= 3 ? 4 : level <= 6 ? 5 : 6);
  const ink = pick(colors);
  let word = pick(colors);
  if (n(100) < 85) word = pick(colors.filter((c) => c.name !== ink.name));
  const rule = level <= 3 ? "ink" : level <= 6 ? (i % 2 ? "word" : "ink") : pick(["ink", "word"]);
  return { rule, word: word.name, inkColor: ink.value, answer: rule === "ink" ? ink.name : word.name, choices: shuffle(colors.map((c) => c.name)) };
}

/* ---------- Odd one out ---------- */
const SIMILAR = [["O", "Q"], ["E", "F"], ["b", "d"], ["p", "q"], ["M", "N"], ["▲", "△"], ["■", "□"], ["◐", "◑"], ["6", "9"], ["C", "G"]];
function oddRound(level) {
  const size = level <= 2 ? 3 : level <= 5 ? 4 : level <= 8 ? 5 : 6;
  const cells = size * size, odd = n(cells);
  let base, diff, style = {}, oddStyle = {};
  if (level <= 3) { [base, diff] = pick([["●", "◆"], ["■", "▲"], ["★", "●"], ["♥", "♦"]]); }
  else if (level <= 6) { [base, diff] = pick(SIMILAR); }
  else {
    base = diff = "●";
    const hue = n(360), delta = Math.max(8, 24 - (level - 7) * 6);
    style = { color: `hsl(${hue} 70% 62%)` }; oddStyle = { color: `hsl(${hue} 70% ${62 + delta}%)` };
  }
  return { size, cells: Array.from({ length: cells }, (_, i) => (i === odd ? { sym: diff, style: oddStyle } : { sym: base, style })), answer: String(odd) };
}

/* ---------- Logic ---------- */
const LOGIC = {
  easy: [
    ["If all bloops are razzies and all razzies are lazzies, are all bloops definitely lazzies?", "Yes", ["Yes", "No", "Cannot tell", "Only some"]],
    ["Tom is taller than Sam. Sam is taller than Raj. Who is the shortest?", "Raj", ["Tom", "Sam", "Raj", "Cannot tell"]],
    ["What comes next: Monday, Wednesday, Friday, …?", "Sunday", ["Saturday", "Sunday", "Tuesday", "Thursday"]],
    ["Which word does not belong: Apple, Banana, Carrot, Mango?", "Carrot", ["Apple", "Banana", "Carrot", "Mango"]],
    ["A clock shows 3:00. What is the angle between its hands?", "90°", ["45°", "90°", "120°", "180°"]],
    ["You have 4 apples, eat 1, then buy 3 more. How many do you have?", "6", ["5", "6", "7", "8"]],
    ["Which number is the odd one out: 2, 4, 6, 9, 8?", "9", ["2", "6", "9", "8"]],
    ["Cat is to kitten as dog is to …?", "puppy", ["puppy", "bone", "bark", "wolf"]],
  ],
  medium: [
    ["If 5 machines make 5 widgets in 5 minutes, how long do 100 machines need to make 100 widgets?", "5 minutes", ["1 minute", "5 minutes", "20 minutes", "100 minutes"]],
    ["A farmer has 17 sheep. All but 9 run away. How many are left?", "9", ["8", "9", "17", "26"]],
    ["Which is heavier: a kilo of feathers or a kilo of iron?", "Same", ["Feathers", "Iron", "Same", "Cannot tell"]],
    ["Anna is 2 years older than Ben. In 5 years their ages add up to 30. How old is Ben now?", "9", ["7", "8", "9", "10"]],
    ["Pointing at a man, Priya says: “His mother is my mother’s only daughter.” Who is the man to Priya?", "Son", ["Brother", "Son", "Nephew", "Father"]],
    ["Complete the series: A, C, F, J, …?", "O", ["N", "O", "P", "Q"]],
    ["How many times can you subtract 5 from 25?", "Once", ["Once", "4 times", "5 times", "Never"]],
    ["If 3 cats catch 3 mice in 3 minutes, how many cats catch 100 mice in 100 minutes?", "3", ["3", "10", "33", "100"]],
  ],
  hard: [
    ["Five friends sit in a row. E is at the far left. A is left of B, C is right of B and left of D. Who sits in the middle?", "B", ["A", "B", "C", "D"]],
    ["What is the next number: 1, 1, 2, 3, 5, 8, …?", "13", ["11", "12", "13", "15"]],
    ["A bat and a ball cost $1.10. The bat costs $1.00 more than the ball. How much is the ball?", "5 cents", ["5 cents", "10 cents", "15 cents", "1 cent"]],
    ["In a race you overtake the person in second place. What place are you in now?", "Second", ["First", "Second", "Third", "Cannot tell"]],
    ["If the day before yesterday was Thursday, what is tomorrow?", "Sunday", ["Friday", "Saturday", "Sunday", "Monday"]],
    ["Which number comes next: 3, 6, 11, 18, 27, …?", "38", ["36", "38", "40", "42"]],
    ["A is B’s sister. C is B’s mother. D is C’s father. How is A related to D?", "Granddaughter", ["Daughter", "Niece", "Granddaughter", "Great-granddaughter"]],
    ["Which is greater: 2¹⁰ or 10³?", "2¹⁰", ["2¹⁰", "10³", "They are equal", "Cannot tell"]],
  ],
};
function logicRounds(level, count) {
  const tier = level <= 3 ? "easy" : level <= 7 ? "medium" : "hard";
  const lower = tier === "hard" ? LOGIC.medium : tier === "medium" ? LOGIC.easy : LOGIC.easy;
  const pool = [...shuffle(LOGIC[tier]), ...shuffle(lower)].slice(0, count);
  return pool.map(([prompt, answer, choices]) => ({ prompt, answer, choices: shuffle(choices) }));
}

/* ---------- Sudoku ---------- */
function makeSudoku(level) {
  const size = level <= 3 ? 3 : 4;
  let grid;
  if (size === 3) {
    const base = [[1, 2, 3], [2, 3, 1], [3, 1, 2]];
    const rows = shuffle([0, 1, 2]), cols = shuffle([0, 1, 2]), digits = shuffle([1, 2, 3]);
    grid = rows.map((r) => cols.map((c) => digits[base[r][c] - 1]));
  } else {
    const base = [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]];
    const bandOrder = shuffle([0, 1]);
    const rows = bandOrder.flatMap((b) => shuffle([0, 1]).map((r) => b * 2 + r));
    const stackOrder = shuffle([0, 1]);
    const cols = stackOrder.flatMap((s) => shuffle([0, 1]).map((c) => s * 2 + c));
    const digits = shuffle([1, 2, 3, 4]);
    grid = rows.map((r) => cols.map((c) => digits[base[r][c] - 1]));
  }
  const blanks = size === 3 ? level : level;
  const hidden = new Set(shuffle(Array.from({ length: size * size }, (_, i) => i)).slice(0, Math.min(blanks, size * size - 4)));
  return { size, solution: grid.flat(), given: grid.flat().map((v, i) => (hidden.has(i) ? 0 : v)) };
}

/* ---------- Public API ---------- */
export function makeChallenge(id, level = 1) {
  const L = Math.min(10, Math.max(1, level));
  const base = 10 + L * 4;
  switch (id) {
    case "number": {
      const len = 3 + Math.ceil(L * 0.7);
      const seq = Array.from({ length: len }, () => n(10)).map((v, i) => (i === 0 && v === 0 ? 1 : v));
      const reverse = L >= 8;
      return { type: "memory", kind: "number", prompt: reverse ? "Memorize the digits, then type them in REVERSE order." : "Memorize the digits, then type them back.", display: seq.join(" "), answer: (reverse ? [...seq].reverse() : seq).join(""), seconds: 3 + Math.ceil(len * 0.45), base };
    }
    case "words": {
      const count = 3 + Math.floor(L * 0.65);
      const words = shuffle(WORDS).slice(0, count);
      return { type: "memory", kind: "words", prompt: "Memorize the words, then type them back (any order).", display: words.join("  •  "), words, seconds: 3 + Math.ceil(count * 0.8), base };
    }
    case "sequence": {
      const tiles = L <= 3 ? 4 : L <= 6 ? 6 : 9;
      const len = 2 + Math.ceil(L * 0.8);
      return { type: "sequence", prompt: "Watch the tiles light up, then repeat the order.", tiles, sequence: Array.from({ length: len }, () => n(tiles)), flashMs: Math.max(260, 650 - L * 38), base };
    }
    case "math": return { type: "rounds", kind: "math", prompt: "Solve each one before the timer runs out.", rounds: Array.from({ length: 4 + Math.floor(L / 2) }, () => mathRound(L)), timePer: Math.round((20 - L * 1.3) * 10) / 10, base };
    case "pattern": return { type: "rounds", kind: "pattern", prompt: "Pick the number that comes next.", rounds: Array.from({ length: 3 + Math.floor(L / 3) }, () => patternRound(L)), timePer: L >= 4 ? Math.max(8, 22 - L) : 0, base };
    case "spatial": return { type: "rounds", kind: "spatial", prompt: "Rotate the shape in your mind, then pick the match. Mirror images are traps.", rounds: Array.from({ length: 3 + Math.floor(L / 3) }, () => spatialRound(L)), timePer: L >= 6 ? Math.max(6, 16 - L) : 0, base };
    case "stroop": return { type: "rounds", kind: "stroop", prompt: "Follow the rule shown on each round.", rounds: Array.from({ length: 4 + Math.floor(L / 2) }, (_, i) => stroopRound(L, i)), timePer: L < 4 ? 0 : Math.round(Math.max(2.5, 7 - (L - 3) * 0.6) * 10) / 10, base };
    case "odd": return { type: "rounds", kind: "odd", prompt: "Tap the one that is different.", rounds: Array.from({ length: 3 + Math.floor(L / 2) }, () => oddRound(L)), timePer: L >= 5 ? Math.max(5, 13 - L) : 0, base };
    case "logic": { const count = 3 + Math.floor(L / 3); return { type: "rounds", kind: "logic", prompt: "Think it through and choose the best answer.", rounds: logicRounds(L, count), timePer: L >= 7 ? 40 : 0, base }; }
    case "reaction": return { type: "reaction", prompt: "Wait for green, then tap fast. Amber is a decoy. Don’t tap it!", rounds: 1 + Math.floor((L - 1) / 3), size: Math.round(170 - L * 9), decoys: L >= 5, threshold: 700 - L * 30, base };
    case "pairs": {
      const symbols = ["☾", "✦", "☁", "♧", "❀", "⚡", "♞", "✿", "☂", "⚓", "♫", "☀"];
      const pairs = Math.min(12, 3 + Math.ceil(L * 0.9));
      const cards = shuffle([...symbols.slice(0, pairs), ...symbols.slice(0, pairs)]);
      return { type: "pairs", prompt: "Flip two cards at a time and match every pair in as few moves as you can.", cards, pairs, cols: cards.length <= 12 ? 4 : 6, base };
    }
    case "sudoku": return { type: "sudoku", prompt: "Fill every empty cell. No repeats in any row, column" + (L > 3 ? " or 2×2 box." : "."), ...makeSudoku(L), base };
    default: return { type: "rounds", kind: "logic", prompt: "", rounds: [], timePer: 0, base };
  }
}

export const pointsFor = (base, stars) => Math.round(base * (0.5 + stars * 0.25));
