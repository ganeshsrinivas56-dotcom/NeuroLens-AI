import { useCallback, useEffect, useRef, useState } from "react";
import { makeChallenge, starsFromRatio, pointsFor } from "./levels.js";
import { MAX_LEVEL, gameList, levelNames, tierOf } from "../data.js";

const TILE_COLORS = ["#ff7a90", "#6fb3ff", "#5fe0a8", "#ffd36a", "#b98cff", "#ff9a52", "#5fd8e8", "#f08ad9", "#b9d86a"];
const TILE_SYMBOLS = ["✦", "●", "◆", "■", "▲", "★", "♥", "☾", "✿"];

export function Stars({ value, size = "md", animate = false }) {
  return (
    <span className={`stars stars-${size}`} aria-label={`${value} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <i key={i} className={`${i <= value ? "on" : ""} ${animate ? "pop" : ""}`} style={{ "--i": i }}>★</i>
      ))}
    </span>
  );
}

function Confetti() {
  return (
    <div className="confetti" aria-hidden="true">
      {Array.from({ length: 34 }, (_, i) => (
        <i key={i} style={{ "--x": `${(i * 29) % 100}%`, "--d": `${(i % 7) * 0.12}s`, "--r": `${(i * 47) % 360}deg`, "--h": `${(i * 37) % 360}`, "--s": `${0.6 + ((i * 13) % 10) / 14}` }} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Memory (numbers / words)                                           */
/* ------------------------------------------------------------------ */
function MemoryGame({ ch, onDone }) {
  const [show, setShow] = useState(true);
  const [value, setValue] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setShow(false), ch.seconds * 1000);
    return () => clearTimeout(t);
  }, [ch.seconds]);
  const submit = () => {
    if (ch.kind === "number") {
      const typed = value.replace(/\s/g, "");
      let hit = 0;
      for (let i = 0; i < ch.answer.length; i++) if (typed[i] === ch.answer[i]) hit++;
      const total = ch.answer.length;
      onDone({ ratio: typed.length > total ? Math.max(0, (hit - 1) / total) : hit / total, detail: `${hit} of ${total} digits in the right place` });
    } else {
      const typed = value.toLowerCase().split(/[\s,]+/).filter(Boolean);
      const hit = ch.words.filter((w) => typed.includes(w)).length;
      onDone({ ratio: hit / ch.words.length, detail: `${hit} of ${ch.words.length} words recalled` });
    }
  };
  return (
    <>
      <div className={`memory-display ${show ? "" : "concealed"}`}>{show ? ch.display : "• • • • • •"}</div>
      {show ? (
        <div className="memory-timer" style={{ "--dur": `${ch.seconds}s` }}><i /></div>
      ) : (
        <>
          <input className="game-input" autoFocus value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === "Enter" && value.trim() && submit()} placeholder={ch.kind === "words" ? "Type the words, separated by spaces or commas" : ch.answer.length > 0 && ch.prompt.includes("REVERSE") ? "Digits in reverse order" : "Type the digits"} />
          <button className="primary-btn" onClick={submit} disabled={!value.trim()}>Submit answer</button>
        </>
      )}
      <p className="micro-note">{show ? `Memorize now. It hides in ${ch.seconds} seconds.` : "Hidden. Enter what you remember."}</p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Sequence                                                           */
/* ------------------------------------------------------------------ */
function SequenceGame({ ch, onDone }) {
  const [flash, setFlash] = useState(-1);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [wrong, setWrong] = useState(-1);
  useEffect(() => {
    const timers = [];
    ch.sequence.forEach((v, i) => {
      timers.push(setTimeout(() => setFlash(v), 800 + i * (ch.flashMs + 280)));
      timers.push(setTimeout(() => setFlash(-1), 800 + i * (ch.flashMs + 280) + ch.flashMs));
    });
    timers.push(setTimeout(() => setReady(true), 800 + ch.sequence.length * (ch.flashMs + 280)));
    return () => timers.forEach(clearTimeout);
  }, [ch]);
  const tap = (x) => {
    if (!ready) return;
    if (x === ch.sequence[step]) {
      if (step + 1 === ch.sequence.length) onDone({ stars: 3 - mistakes, detail: mistakes ? `${mistakes} slip${mistakes > 1 ? "s" : ""}` : "Flawless run" });
      else setStep(step + 1);
    } else {
      setWrong(x); setTimeout(() => setWrong(-1), 380);
      if (mistakes + 1 > 2) onDone({ stars: 0, detail: "Three slips" });
      else setMistakes(mistakes + 1);
    }
  };
  const cols = ch.tiles === 4 ? 2 : 3;
  return (
    <>
      <div className="sequence-board" style={{ gridTemplateColumns: `repeat(${cols}, 78px)` }}>
        {Array.from({ length: ch.tiles }, (_, x) => (
          <button key={x} disabled={!ready} className={`${flash === x ? "flash" : ""} ${wrong === x ? "wrong" : ""}`} style={{ "--tile": TILE_COLORS[x] }} onClick={() => tap(x)}>{TILE_SYMBOLS[x]}</button>
        ))}
      </div>
      <div className="lives" aria-label={`${2 - mistakes + 1} tries left`}>{[0, 1, 2].map((i) => <i key={i} className={i < 3 - mistakes ? "on" : ""}>♥</i>)}</div>
      <p className="micro-note">{ready ? `Repeat the pattern · ${step}/${ch.sequence.length}` : "Watch the pattern…"}</p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Reaction                                                           */
/* ------------------------------------------------------------------ */
function ReactionGame({ ch, onDone }) {
  const [state, setState] = useState("wait");
  const [round, setRound] = useState(0);
  const [msg, setMsg] = useState("Wait for green…");
  const timesRef = useRef([]);
  const startRef = useRef(0);
  useEffect(() => {
    if (state !== "wait") return undefined;
    const decoy = ch.decoys && Math.random() < 0.45;
    const t = setTimeout(() => {
      if (decoy) setState("decoy");
      else { startRef.current = performance.now(); setState("ready"); }
    }, decoy ? 700 + Math.random() * 900 : 1200 + Math.random() * 2200);
    return () => clearTimeout(t);
  }, [state, ch.decoys]);
  useEffect(() => {
    if (state !== "decoy") return undefined;
    const t = setTimeout(() => setState("wait"), 850);
    return () => clearTimeout(t);
  }, [state]);
  useEffect(() => {
    if (state !== "between") return undefined;
    const t = setTimeout(() => {
      if (timesRef.current.length >= ch.rounds) {
        const avg = Math.round(timesRef.current.reduce((a, b) => a + b, 0) / timesRef.current.length);
        const stars = avg <= ch.threshold * 0.7 ? 3 : avg <= ch.threshold * 0.85 ? 2 : avg <= ch.threshold ? 1 : 0;
        onDone({ stars, detail: `Average ${avg} ms · target under ${ch.threshold} ms` });
      } else { setRound((r) => r + 1); setMsg("Wait for green…"); setState("wait"); }
    }, 1000);
    return () => clearTimeout(t);
  }, [state, ch, onDone]);
  const tap = () => {
    if (state === "wait" || state === "decoy") { timesRef.current.push(1000); setMsg(state === "wait" ? "Too soon! +1000 ms penalty" : "That was a decoy! +1000 ms penalty"); setState("between"); }
    else if (state === "ready") { const ms = Math.round(performance.now() - startRef.current); timesRef.current.push(ms); setMsg(`${ms} ms`); setState("between"); }
  };
  const label = state === "wait" ? "Wait…" : state === "decoy" ? "Hold…" : state === "ready" ? "TAP!" : msg;
  return (
    <>
      <button className={`reaction-target ${state}`} style={{ width: ch.size + 20, height: ch.size + 20 }} onClick={tap}>{label}</button>
      <p className="micro-note">Round {Math.min(round + 1, ch.rounds)} of {ch.rounds}</p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Pairs                                                              */
/* ------------------------------------------------------------------ */
function PairsGame({ ch, onDone }) {
  const [open, setOpen] = useState([]);
  const [matched, setMatched] = useState([]);
  const [moves, setMoves] = useState(0);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const pick = (i) => {
    if (open.includes(i) || matched.includes(i) || open.length === 2) return;
    const next = [...open, i];
    setOpen(next);
    if (next.length === 2) {
      const m = moves + 1;
      setMoves(m);
      if (ch.cards[next[0]] === ch.cards[next[1]]) {
        const all = [...matched, ...next];
        timer.current = setTimeout(() => {
          setMatched(all); setOpen([]);
          if (all.length === ch.cards.length) {
            const r = m / ch.pairs;
            onDone({ stars: r <= 1.6 ? 3 : r <= 2.4 ? 2 : 1, detail: `${m} moves for ${ch.pairs} pairs` });
          }
        }, 350);
      } else timer.current = setTimeout(() => setOpen([]), 750);
    }
  };
  return (
    <>
      <div className="pairs-grid" style={{ gridTemplateColumns: `repeat(${ch.cols}, 62px)` }}>
        {ch.cards.map((x, i) => {
          const up = open.includes(i) || matched.includes(i);
          return <button key={i} className={`${up ? "revealed" : ""} ${matched.includes(i) ? "matched" : ""}`} onClick={() => pick(i)}>{up ? x : "?"}</button>;
        })}
      </div>
      <p className="micro-note">Moves · {moves} · Pairs found {matched.length / 2}/{ch.pairs}</p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Sudoku                                                             */
/* ------------------------------------------------------------------ */
function sudokuConflicts(vals, size) {
  const bad = new Set();
  const groups = [];
  for (let i = 0; i < size; i++) {
    groups.push(Array.from({ length: size }, (_, j) => i * size + j));
    groups.push(Array.from({ length: size }, (_, j) => j * size + i));
  }
  if (size === 4) for (let b = 0; b < 4; b++) { const r0 = (b >> 1) * 2, c0 = (b & 1) * 2; groups.push([0, 1, 2, 3].map((k) => (r0 + (k >> 1)) * 4 + c0 + (k & 1))); }
  groups.forEach((g) => {
    const seen = {};
    g.forEach((idx) => { const v = vals[idx]; if (v) (seen[v] = seen[v] || []).push(idx); });
    Object.values(seen).forEach((list) => { if (list.length > 1) list.forEach((k) => bad.add(k)); });
  });
  return bad;
}
function SudokuGame({ ch, onDone }) {
  const [vals, setVals] = useState(ch.given);
  const [sel, setSel] = useState(() => ch.given.findIndex((v) => v === 0));
  const [attempts, setAttempts] = useState(0);
  const [bad, setBad] = useState(new Set());
  const [note, setNote] = useState("");
  const setCell = useCallback((d) => {
    if (sel >= 0 && ch.given[sel] === 0) setVals((v) => v.map((x, i) => (i === sel ? d : x)));
    setBad(new Set());
  }, [ch.given, sel]);
  useEffect(() => {
    const onKey = (e) => { const d = Number(e.key); if (d >= 1 && d <= ch.size) setCell(d); if (e.key === "Backspace" || e.key === "Delete") setCell(0); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ch.size, setCell]);
  const filled = vals.every(Boolean);
  const check = () => {
    const conflicts = sudokuConflicts(vals, ch.size);
    if (conflicts.size === 0) return onDone({ stars: 3 - attempts, detail: attempts ? `Solved on check ${attempts + 1}` : "Solved on the first check" });
    const used = attempts + 1;
    setAttempts(used);
    if (used >= 3) return onDone({ stars: 0, detail: "Out of checks" });
    setBad(new Set([...conflicts].filter((i) => ch.given[i] === 0)));
    setNote(`Some numbers repeat. ${3 - used} check${3 - used > 1 ? "s" : ""} left.`);
    return undefined;
  };
  return (
    <>
      <div className="mini-sudoku" style={{ gridTemplateColumns: `repeat(${ch.size}, 54px)` }}>
        {vals.map((v, i) => (
          <button key={i} className={`${ch.given[i] ? "given" : "editable"} ${sel === i ? "sel" : ""} ${bad.has(i) ? "bad" : ""} ${ch.size === 4 && i % 4 === 1 ? "box-r" : ""} ${ch.size === 4 && i >= 4 && i < 8 ? "box-b" : ""}`} onClick={() => setSel(i)}>{v || ""}</button>
        ))}
      </div>
      <div className="numpad">
        {Array.from({ length: ch.size }, (_, k) => <button key={k} onClick={() => setCell(k + 1)}>{k + 1}</button>)}
        <button className="erase" onClick={() => setCell(0)} aria-label="Clear cell">⌫</button>
      </div>
      <button className="primary-btn" disabled={!filled} onClick={check}>Check grid</button>
      <p className="micro-note">{note || "Tap a cell, then a number. You also can use your keyboard."}</p>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Round-based games                                                  */
/* ------------------------------------------------------------------ */
function RoundsGame({ ch, onDone }) {
  const [r, setR] = useState(0);
  const [score, setScore] = useState(0);
  const [fb, setFb] = useState(null);
  const [left, setLeft] = useState(ch.timePer);
  const [typed, setTyped] = useState("");
  const lock = useRef(false);
  const round = ch.rounds[r];
  const submit = (val) => {
    if (lock.current) return;
    lock.current = true;
    const ok = val !== null && String(val).trim().toLowerCase() === String(round.answer).toLowerCase();
    setFb(ok ? "good" : "bad");
    const next = score + (ok ? 1 : 0);
    setTimeout(() => {
      if (r + 1 >= ch.rounds.length) onDone({ ratio: next / ch.rounds.length, detail: `${next} of ${ch.rounds.length} correct` });
      else { setScore(next); setR(r + 1); setFb(null); setTyped(""); setLeft(ch.timePer); lock.current = false; }
    }, 650);
  };
  const submitRef = useRef(submit);
  useEffect(() => { submitRef.current = submit; });
  const running = fb === null;
  useEffect(() => {
    if (!ch.timePer || !running) return undefined;
    const t0 = Date.now();
    const id = setInterval(() => {
      const l = ch.timePer - (Date.now() - t0) / 1000;
      if (l <= 0) { clearInterval(id); setLeft(0); submitRef.current(null); } else setLeft(l);
    }, 100);
    return () => clearInterval(id);
  }, [r, ch.timePer, running]);

  let body = null;
  if (ch.kind === "math") {
    body = (
      <>
        <div className="big-prompt">{round.prompt} = ?</div>
        <input className="game-input" autoFocus inputMode="numeric" value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === "Enter" && typed.trim() && submit(typed)} placeholder="Your answer" disabled={!running} />
        <button className="primary-btn" disabled={!typed.trim() || !running} onClick={() => submit(typed)}>Check answer</button>
      </>
    );
  } else if (ch.kind === "pattern") {
    body = (<><div className="big-prompt">{round.prompt}</div><div className="answer-grid">{round.choices.map((x) => <button key={x} disabled={!running} onClick={() => submit(x)}>{x}</button>)}</div></>);
  } else if (ch.kind === "logic") {
    body = (<><div className="logic-q">{round.prompt}</div><div className="answer-grid wide">{round.choices.map((x) => <button key={x} disabled={!running} onClick={() => submit(x)}>{x}</button>)}</div></>);
  } else if (ch.kind === "spatial") {
    body = (
      <>
        <p className="round-ask">Which option is this shape turned <b>{round.angle}° clockwise</b>?</p>
        <div className="glyph-ref"><span style={{ transform: `rotate(${round.refRot}deg)` }}>F</span></div>
        <div className="answer-grid glyphs">{round.choices.map((c) => <button key={c.id} disabled={!running} onClick={() => submit(c.id)}><span className="glyph" style={{ transform: `rotate(${c.rot}deg) scaleX(${c.flip ? -1 : 1})` }}>F</span></button>)}</div>
      </>
    );
  } else if (ch.kind === "stroop") {
    body = (
      <>
        <span className={`rule-badge ${round.rule}`}>{round.rule === "ink" ? "Pick the INK color" : "Pick the WORD"}</span>
        <div className="stroop-word" key={r} style={{ color: round.inkColor }}>{round.word}</div>
        <div className="answer-grid">{round.choices.map((x) => <button key={x} disabled={!running} onClick={() => submit(x)}>{x}</button>)}</div>
      </>
    );
  } else if (ch.kind === "odd") {
    body = (
      <div className="odd-grid" style={{ gridTemplateColumns: `repeat(${round.size}, ${round.size > 4 ? 48 : 60}px)` }}>
        {round.cells.map((c, i) => <button key={i} disabled={!running} style={c.style} onClick={() => submit(String(i))}>{c.sym}</button>)}
      </div>
    );
  }
  return (
    <div className={`rounds fb-${fb || "none"}`}>
      <div className="round-head">
        <span>Round {r + 1}/{ch.rounds.length}</span>
        <span className="round-dots">{ch.rounds.map((_, i) => <i key={i} className={i < r ? "done" : i === r ? "now" : ""} />)}</span>
        <span>{score} correct</span>
      </div>
      {ch.timePer > 0 && <div className={`time-bar ${left < ch.timePer * 0.25 ? "low" : ""}`}><i style={{ width: `${Math.max(0, (left / ch.timePer) * 100)}%` }} /></div>}
      <div className="round-body" key={r}>{body}</div>
      {fb && <div className={`fb-pop ${fb}`}>{fb === "good" ? "✓" : "✕"}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Arena shell                                                        */
/* ------------------------------------------------------------------ */
export default function GameArena({ gameId, level, stars: bestStars, onFinish, onRetry, onNext, onLevels, onLibrary }) {
  const game = gameList.find((g) => g[0] === gameId);
  const [ch] = useState(() => makeChallenge(gameId, level));
  const [result, setResult] = useState(null);
  const finished = useRef(false);
  const done = useCallback(({ ratio, stars, detail }) => {
    if (finished.current) return;
    finished.current = true;
    const s = stars ?? starsFromRatio(ratio);
    const res = { pass: s > 0, stars: s, points: s > 0 ? pointsFor(ch.base, s) : 0, detail };
    setResult(res);
    onFinish(res);
  }, [ch, onFinish]);

  if (result) {
    return (
      <div className={`arena result ${result.pass ? "win" : "lose"}`}>
        {result.pass && <Confetti />}
        <span className="game-label">LEVEL {level} · {levelNames[level - 1].toUpperCase()}</span>
        <div className="game-emoji">{result.pass ? "🏆" : "💜"}</div>
        <h2>{result.stars === 3 ? "Perfect run!" : result.pass ? "Level cleared" : "So close. Try again"}</h2>
        <Stars value={result.stars} size="lg" animate />
        <p>{result.detail}. {result.pass ? `You earned ${result.points} points.` : "You need at least one star to unlock the next level."}</p>
        {result.pass && level < MAX_LEVEL && (bestStars || 0) === 0 && <p className="unlock-note">🔓 Level {level + 1} unlocked</p>}
        <div className="result-actions">
          {result.pass && level < MAX_LEVEL && <button className="primary-btn" onClick={onNext}>Next level →</button>}
          <button className={result.pass ? "secondary-btn" : "primary-btn"} onClick={onRetry}>{result.pass ? "Play again" : "Retry level"}</button>
          <button className="secondary-btn" onClick={onLevels}>Level map</button>
          <button className="secondary-btn" onClick={onLibrary}>All games</button>
        </div>
      </div>
    );
  }
  const Body = { memory: MemoryGame, sequence: SequenceGame, reaction: ReactionGame, pairs: PairsGame, sudoku: SudokuGame, rounds: RoundsGame }[ch.type];
  return (
    <div className="arena">
      <div className="arena-top">
        <button className="back-library" onClick={onLevels}>← Level map</button>
        <span className="level-chip">Level {level} · {tierOf(level)}</span>
      </div>
      <span className="game-label">{game[4].toUpperCase()}</span>
      <h2>{game[1]}</h2>
      <p className="arena-prompt">{ch.prompt}</p>
      <Body ch={ch} onDone={done} />
    </div>
  );
}
