import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import "./ui-v3.css";
import { sections, gameList, skills, MAX_LEVEL, tierOf, tierOfItem, levelNames } from "./data.js";
import GameArena, { Stars } from "./games/GameArena.jsx";
import RelaxPanel from "./components/RelaxPanel.jsx";
import Assistant from "./components/Assistant.jsx";
import Translator from "./components/Translator.jsx";
import { TrendArea, SkillRadar, Heatmap, Skyline, ClockChart, StarsDonut, CalmBubbles } from "./components/Charts.jsx";
import { makeSampleProgress } from "./sample.js";

const emptyProgress = () => ({ history: [], relaxMinutes: 0, levels: {}, relaxLog: [] });
const loadProgress = (storageKey = "neurolens-progress") => {
  try {
    const s = JSON.parse(localStorage.getItem(storageKey) || "{}");
    return {
      history: Array.isArray(s.history) ? s.history : [],
      relaxMinutes: Number(s.relaxMinutes) || 0,
      levels: s.levels && typeof s.levels === "object" ? s.levels : {},
      relaxLog: Array.isArray(s.relaxLog) ? s.relaxLog : [],
    };
  } catch { return emptyProgress(); }
};

const dayStamp = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
function streakOf(history, relaxLog) {
  const days = new Set([...history, ...relaxLog].map((x) => dayStamp(x.date)));
  let cursor = dayStamp(Date.now()), n = 0;
  if (!days.has(cursor)) cursor -= 86400000;
  while (days.has(cursor)) { n++; cursor -= 86400000; }
  return n;
}
const levelFromPoints = (pts) => { const lvl = Math.floor(Math.sqrt(pts / 60)) + 1; const base = 60 * (lvl - 1) ** 2, next = 60 * lvl ** 2; return { lvl, pct: Math.round(((pts - base) / (next - base)) * 100), toNext: next - pts }; };

function CountUp({ value, suffix = "" }) {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (reduce) return undefined;
    let raf; const start = performance.now(), a = from.current, b = Number(value) || 0;
    const tick = (t) => { const p = Math.min(1, (t - start) / 900); setShown(Math.round(a + (b - a) * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick); else from.current = b; };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduce]);
  return <>{reduce ? value : shown}{suffix}</>;
}

function Typewriter({ phrases }) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [del, setDel] = useState(false);
  useEffect(() => {
    const full = phrases[i];
    const t = setTimeout(() => {
      if (!del && n < full.length) setN(n + 1);
      else if (!del) setDel(true);
      else if (n > 0) setN(n - 1);
      else { setDel(false); setI((i + 1) % phrases.length); }
    }, !del && n === full.length ? 1500 : del ? 28 : 55);
    return () => clearTimeout(t);
  }, [i, n, del, phrases]);
  return <span className="typewriter">{phrases[i].slice(0, n)}<i /></span>;
}
const TAGLINES = ["Train your memory.", "Calm your mind.", "Translate in seconds.", "Build a daily streak."];

function ChartCard({ eyebrow, title, note, wide, children }) {
  return (
    <section className={`chart-card ${wide ? "wide" : ""}`}>
      <header><span className="top-eyebrow">{eyebrow}</span><h3>{title}</h3>{note && <p>{note}</p>}</header>
      {children}
    </section>
  );
}

function App() {
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authConfirm, setAuthConfirm] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [active, setActive] = useState("home");
  const [messages, setMessages] = useState([]);

  const [selectedGame, setSelectedGame] = useState("number");
  const [gameView, setGameView] = useState("library");
  const [playLevel, setPlayLevel] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState(loadProgress);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const googleError = params.get("authError");
    if (googleError) {
      const messages = {
        google_not_configured: "Google sign-in is not configured on the server.",
        google_state_invalid: "Google sign-in expired. Please try again.",
        google_cancelled: "Google sign-in was cancelled.",
        google_code_missing: "Google did not return an authorization code.",
        google_email_unverified: "Google did not verify this email address.",
        google_signin_failed: "Google sign-in failed. Please try again.",
      };
      setAuthError(messages[googleError] || "Google sign-in failed. Please try again.");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    let alive = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then(async (response) => (response.ok ? (await response.json()).user : null))
      .then((user) => { if (!alive) return; if (user) { setProgress(loadProgress(`neurolens-progress-${user.id}`)); setAuthUser(user); } })
      .catch(() => {})
      .finally(() => { if (alive) setAuthLoading(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!authUser) return;
    localStorage.setItem(`neurolens-progress-${authUser.id}`, JSON.stringify(progress));
  }, [progress, authUser]);

  const data = preview || progress;
  const { history, levels, relaxLog } = data;
  const totalPoints = history.reduce((s, i) => s + (i.points || 0), 0);
  const passed = history.filter((x) => x.correct).length;
  const passRate = history.length ? Math.round((passed / history.length) * 100) : 0;
  const streak = streakOf(history, relaxLog);
  const xp = levelFromPoints(totalPoints);
  const totalStars = gameList.reduce((a, g) => a + Object.values(levels[g[0]] || {}).reduce((x, y) => x + y, 0), 0);
  const categoryScores = skills.map((cat) => {
    const ids = gameList.filter((g) => g[4] === cat).map((g) => g[0]);
    const items = history.filter((h) => ids.includes(h.game));
    return { name: cat, value: items.length ? Math.round((items.filter((x) => x.correct).length / items.length) * 100) : 0, count: items.length };
  });
  const recent = history.slice(-20);

  /* ---------- games ---------- */
  const starsFor = (game, level) => (levels[game] || {})[level] || 0;
  const unlocked = (game, level) => level === 1 || starsFor(game, level - 1) > 0;
  const openGame = (id) => { setSelectedGame(id); setGameView("levels"); };
  const startLevel = (level) => { setPlayLevel(level); setAttempt((a) => a + 1); setGameView("play"); };
  const recordResult = useCallback((res) => {
    const game = gameList.find((g) => g[0] === selectedGame);
    setProgress((p) => {
      const item = { game: selectedGame, name: game[1], level: playLevel, tier: tierOf(playLevel), correct: res.pass, stars: res.stars, points: res.points, date: new Date().toISOString() };
      const levelsNext = { ...p.levels };
      if (res.stars > 0) levelsNext[selectedGame] = { ...(p.levels[selectedGame] || {}), [playLevel]: Math.max((p.levels[selectedGame] || {})[playLevel] || 0, res.stars) };
      return { ...p, history: [...p.history, item], levels: levelsNext };
    });
  }, [selectedGame, playLevel]);
  const recordRelax = useCallback(({ minutes, scene }) => {
    setProgress((p) => ({ ...p, relaxMinutes: p.relaxMinutes + minutes, relaxLog: [...p.relaxLog, { date: new Date().toISOString(), minutes, scene }] }));
  }, []);

  /* ---------- auth ---------- */
  const submitAuth = async (event) => {
    event.preventDefault();
    setAuthError("");
    if (authMode === "register" && authPassword !== authConfirm) { setAuthError("Your passwords do not match."); return; }
    setAuthBusy(true);
    try {
      const response = await fetch(`/api/auth/${authMode}`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ name: authName, email: authEmail, password: authPassword }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Authentication failed.");
      setProgress(loadProgress(`neurolens-progress-${result.user.id}`));
      setAuthUser(result.user);
      setAuthPassword(""); setAuthConfirm(""); setAuthName(""); setActive("home");
    } catch (error) { setAuthError(error.message || "Could not connect to the NeuroLens server."); }
    finally { setAuthBusy(false); }
  };
  const logout = async () => {
    try { await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }); } catch { /* still return to login */ }
    setAuthUser(null); setProgress(loadProgress()); setActive("home"); setGameView("library"); setPreview(null);
  };

  useEffect(() => {
    const move = (e) => {
      const c = e.target.closest?.(".feature-card, .mini-stat, .chart-card, .game-choice, .mix-card, .translator, .xp-card");
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--mx", `${e.clientX - r.left}px`); c.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    document.addEventListener("pointermove", move);
    return () => document.removeEventListener("pointermove", move);
  }, []);

  if (authLoading) return <div className="auth-loading"><div className="auth-brand-mark">✧</div><p>Preparing your NeuroLens space…</p></div>;
  if (!authUser) return (
    <main className="auth-screen">
      <div className="auth-ambient auth-ambient-one" /><div className="auth-ambient auth-ambient-two" />
      <section className="auth-card">
        <div className="auth-brand"><div className="auth-brand-mark">✧</div><div><strong>NeuroLens</strong><span>AI WELLNESS</span></div></div>
        <div className="auth-intro"><span className="top-eyebrow">YOUR PERSONAL WELLNESS SPACE</span><h1>{authMode === "login" ? "Welcome back" : "Create your account"}</h1><p>{authMode === "login" ? "Sign in to continue your mind-care journey." : "A calm space for your focus, games and progress."}</p></div>
        <div className="auth-tabs"><button className={authMode === "login" ? "active" : ""} type="button" onClick={() => { setAuthMode("login"); setAuthError(""); }}>Log in</button><button className={authMode === "register" ? "active" : ""} type="button" onClick={() => { setAuthMode("register"); setAuthError(""); }}>Create account</button></div>
        <form className="auth-form" onSubmit={submitAuth}>
          {authMode === "register" && <label>Full name<input autoComplete="name" value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="Your name" required minLength={2} maxLength={70} /></label>}
          <label>Email address<input type="email" autoComplete="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="you@example.com" required maxLength={254} /></label>
          <label>Password<input type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="At least 8 characters" required minLength={8} maxLength={128} /></label>
          {authMode === "register" && <label>Confirm password<input type="password" autoComplete="new-password" value={authConfirm} onChange={(e) => setAuthConfirm(e.target.value)} placeholder="Enter password again" required minLength={8} maxLength={128} /></label>}
          {authError && <p className="auth-error" role="alert">{authError}</p>}
          <button className="primary-btn auth-submit" type="submit" disabled={authBusy}>{authBusy ? "Please wait…" : authMode === "login" ? "Log in to NeuroLens →" : "Create my account →"}</button>
        </form>
        <div className="auth-divider"><span>OR</span></div>
        <button className="google-auth-btn" type="button" onClick={() => { window.location.href = "/api/auth/google"; }}>
          <span className="google-g" aria-hidden="true">G</span>
          Continue with Google
        </button>
        <p className="auth-footnote">Your progress is kept separately for each account on this device.</p>
      </section>
    </main>
  );

  const game = gameList.find((g) => g[0] === selectedGame);
  const gameStars = (id) => Object.values(levels[id] || {}).filter(Boolean).length;

  return (
    <div className="app-shell">
      <div className="aurora" aria-hidden="true"><i /><i /><i />{Array.from({ length: 14 }, (_, i) => <b key={i} style={{ "--i": i }} />)}</div>
      <aside className="sidebar">
        <div className="brand"><div className="brand-icon">✧</div><div><h2>NeuroLens</h2><span>AI WELLNESS</span></div></div>
        <p className="nav-label">WORKSPACE</p>
        <nav>{sections.map((item) => <button key={item.id} className={`nav-item ${active === item.id ? "active" : ""}`} onClick={() => setActive(item.id)}><span className="nav-icon">{item.icon}</span>{item.name}<span className="nav-arrow">↗</span></button>)}</nav>
        <div className="sidebar-bottom">
          <div className="xp-mini"><div><strong>Brain level {xp.lvl}</strong><small>{xp.toNext} pts to level {xp.lvl + 1}</small></div><div className="xp-bar"><i style={{ width: `${xp.pct}%` }} /></div></div>
          <div className="side-note"><span>✦</span><p>Your mind matters. Small moments of care add up.</p></div><span className="version">NEUROLENS AI · V3.0</span>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div><span className="top-eyebrow">YOUR PERSONAL WELLNESS SPACE</span><h3>{sections.find((x) => x.id === active)?.name}</h3></div>
          <div className="profile"><span className="chip-streak" title="Days in a row">🔥 {streak}</span><span className="chip-level">Lv {xp.lvl}</span><span className="profile-name">Welcome, {authUser.name}</span><div className="avatar">{authUser.name.charAt(0).toUpperCase()}</div><button className="logout-btn" onClick={logout}>Log out</button></div>
        </header>
        <div className="content" key={active}>
          {active === "home" && <>
            <section className="welcome-banner"><div className="banner-copy"><span className="welcome-tag">✦ YOUR MIND, YOUR JOURNEY</span><h1>Make space for<br />a <span>brighter mind.</span></h1><p className="banner-type"><Typewriter phrases={TAGLINES} /></p><p>Train your focus across {gameList.length} games and {MAX_LEVEL} levels each, then unwind with your own soundscape.</p><div className="banner-actions"><button className="primary-btn" onClick={() => setActive("games")}>Train your brain →</button><button className="ghost-btn" onClick={() => setActive("relax")}>Find your calm</button></div></div><div className="brain-art"><div className="brain-glow">🧠</div><div className="brain-ring ring-a" /><div className="brain-ring ring-b" /><div className="brain-ring ring-c" /></div><div className="banner-orbit orbit-one" /><div className="banner-orbit orbit-two" /></section>
            <div className="quick-stats">
              <div className="mini-stat"><span>🏆</span><div><strong><CountUp value={totalPoints} /></strong><small>Total points</small></div></div>
              <div className="mini-stat"><span>⭐</span><div><strong><CountUp value={totalStars} /></strong><small>Stars earned</small></div></div>
              <div className="mini-stat"><span>🔥</span><div><strong><CountUp value={streak} /></strong><small>Day streak</small></div></div>
              <div className="mini-stat"><span>🌿</span><div><strong><CountUp value={progress.relaxMinutes} /></strong><small>Relax minutes</small></div></div>
            </div>
            <div className="xp-card"><div className="xp-ring" style={{ "--p": xp.pct }}><span>{xp.lvl}</span></div><div><strong>Brain level {xp.lvl}</strong><p>{xp.toNext} more points to reach level {xp.lvl + 1}. Clear levels with more stars to earn extra points.</p></div><button className="secondary-btn" onClick={() => setActive("progress")}>See progress</button></div>
            <div className="section-heading"><div><span className="top-eyebrow">EXPLORE NEUROLENS</span><h2>Your wellness toolkit</h2></div><span className="muted">Pick a space to begin</span></div>
            <div className="feature-grid">
              {[["✦", "purple", "AI Assistant", "Talk, ask questions and get a little help from your AI companion.", "Start chatting", "assistant"], ["☁", "blue", "Brain Relax", "Guided breathing, eight scenes and a mixer for your own soundscape.", "Find your calm", "relax"], ["◈", "pink", "Brain Games", `${gameList.length} games with ${MAX_LEVEL} levels each. Earn stars to unlock the next.`, "Train your brain", "games"], ["▥", "green", "My Progress", "Seven custom charts of your results, habits and calm.", "View progress", "progress"]].map(([icon, color, title, desc, action, to], i) => (
                <button key={title} className="feature-card" style={{ "--i": i }} onClick={() => setActive(to)}><div className={`feature-icon ${color}`}>{icon}</div><h3>{title}</h3><p>{desc}</p><span>{action} →</span></button>
              ))}
            </div>
            <Translator />
            <div className="tip-card"><span>💡</span><div><strong>A little reminder</strong><p>Consistency matters more than intensity. Take breaks and enjoy the process.</p></div></div>
          </>}

          {active === "assistant" && <Assistant messages={messages} setMessages={setMessages} userName={authUser.name} />}

          {active === "relax" && <RelaxPanel onSession={recordRelax} />}

          {active === "games" && <section className="panel games-panel">
            <div className="panel-heading"><div className="large-icon pink">◈</div><div><h2>Brain training arena</h2><p>{gameList.length} games · {MAX_LEVEL} levels each. Earn a star to unlock the next level.</p></div><span className="score-pill">🏆 {totalPoints} · ⭐ {totalStars}</span></div>

            {gameView === "library" && <div className="game-library" aria-label="Choose a brain game">{gameList.map(([id, name, desc, icon, skill], i) => {
              const cleared = gameStars(id);
              return <button key={id} className="game-choice" style={{ "--i": i }} onClick={() => openGame(id)}><span className="game-choice-icon">{icon}</span><strong>{name}</strong><small>{desc}</small><span className="mini-track"><i style={{ width: `${(cleared / MAX_LEVEL) * 100}%` }} /></span><em>{skill} · {cleared}/{MAX_LEVEL} levels</em></button>;
            })}</div>}

            {gameView === "levels" && <div className="game-card levels-card" key={selectedGame}>
              <button className="back-library" onClick={() => setGameView("library")}>← All games</button>
              <div className="game-emoji">{game[3]}</div><h2>{game[1]}</h2><p>{game[2]}. Choose a level.</p>
              <div className="level-map">{Array.from({ length: MAX_LEVEL }, (_, i) => {
                const lv = i + 1, st = starsFor(selectedGame, lv), open = unlocked(selectedGame, lv);
                return (
                  <button key={lv} className={`level-node tier-${tierOf(lv).toLowerCase()} ${open ? "open" : "locked"} ${st ? "cleared" : ""} ${open && !st ? "next" : ""}`} disabled={!open} style={{ "--i": i }} onClick={() => startLevel(lv)} aria-label={`Level ${lv}, ${levelNames[i]}${open ? "" : ", locked"}`}>
                    <b>{open ? lv : "🔒"}</b><strong>{levelNames[i]}</strong><Stars value={st} size="sm" /><em>{tierOf(lv)}</em>
                  </button>
                );
              })}</div>
              <p className="micro-note">{gameStars(selectedGame)} of {MAX_LEVEL} levels cleared · {Object.values(levels[selectedGame] || {}).reduce((a, b) => a + b, 0)} of {MAX_LEVEL * 3} stars</p>
            </div>}

            {gameView === "play" && <GameArena key={`${selectedGame}-${playLevel}-${attempt}`} gameId={selectedGame} level={playLevel} stars={starsFor(selectedGame, playLevel)} onFinish={recordResult} onRetry={() => startLevel(playLevel)} onNext={() => startLevel(Math.min(MAX_LEVEL, playLevel + 1))} onLevels={() => setGameView("levels")} onLibrary={() => setGameView("library")} />}
          </section>}

          {active === "progress" && <section className="panel progress-panel">
            <div className="panel-heading"><div className="large-icon green">▥</div><div><h2>Your progress</h2><p>{preview ? "Previewing sample data. Your real results are untouched." : "Insights from the challenges you've completed on this device."}</p></div>
              {preview ? <button className="secondary-btn preview-btn" onClick={() => setPreview(null)}>Exit preview</button> : <button className="secondary-btn preview-btn" onClick={() => setPreview(makeSampleProgress())}>Preview with sample data</button>}</div>
            <div className="stats-grid">
              <div className="stat-card"><span>🏆</span><p>Total points</p><strong><CountUp value={totalPoints} /></strong></div>
              <div className="stat-card"><span>🎯</span><p>Games played</p><strong><CountUp value={history.length} /></strong></div>
              <div className="stat-card"><span>✨</span><p>Levels passed</p><strong><CountUp value={passRate} suffix="%" /></strong></div>
              <div className="stat-card"><span>🔥</span><p>Day streak</p><strong><CountUp value={streak} /></strong></div>
            </div>
            <div className="chart-grid">
              <ChartCard wide eyebrow="LAST 20 GAMES" title="Score trend" note="Hover to read each result."><TrendArea items={recent} /></ChartCard>
              <ChartCard eyebrow="SKILL SHAPE" title="Brain radar" note="Pass rate per skill."><SkillRadar scores={categoryScores} /></ChartCard>
              <ChartCard wide eyebrow="LEVEL JOURNEY" title="Your level skyline" note="One tower per game. Each block is a level."><Skyline levels={levels} /></ChartCard>
              <ChartCard eyebrow="STAR COLLECTION" title="Stars earned"><StarsDonut levels={levels} /></ChartCard>
              <ChartCard wide eyebrow="CONSISTENCY" title="Training heatmap" note="Games and relax sessions per day, last 18 weeks."><Heatmap history={history} relaxLog={relaxLog} /></ChartCard>
              <ChartCard eyebrow="BODY CLOCK" title="When you train" note="Games played by hour."><ClockChart history={history} /></ChartCard>
              <ChartCard wide eyebrow="BRAIN RELAX" title="Calm bubbles" note="Minutes of relaxation, last 14 days."><CalmBubbles relaxLog={relaxLog} /></ChartCard>
            </div>
            <div className="progress-info history-panel"><h3>Game history</h3>{history.length ? <div className="history-list">{history.slice().reverse().slice(0, 12).map((x, i) => <div className="history-item" key={`${x.date}-${i}`}><span className={x.correct ? "result-dot good" : "result-dot"} /><div><strong>{x.name}</strong><small>{typeof x.level === "number" ? `Level ${x.level} · ` : ""}{tierOfItem(x)} · {new Date(x.date).toLocaleString()}</small></div>{typeof x.stars === "number" && <Stars value={x.stars} size="sm" />}<b>{x.correct ? `+${x.points}` : "0"} pts</b></div>)}</div> : <p className="muted">No results yet. Complete a brain game to start tracking progress.</p>}</div>
            <button className="secondary-btn export-btn" onClick={() => { const blob = new Blob([JSON.stringify(progress, null, 2)], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "neurolens-progress.json"; a.click(); URL.revokeObjectURL(url); }}>Export my progress ↓</button>
          </section>}
        </div>
        <footer><span>✧ NeuroLens AI</span><span>Take care of your mind. Every day.</span></footer>
      </main>
    </div>
  );
}

export default App;
