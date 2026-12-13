import { useMemo, useState } from "react";
import { gameList, MAX_LEVEL } from "../data.js";

/* All charts are dependency-free SVG. Colours come from CSS variables so they follow the theme. */

const smoothPath = (pts) => {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0]},${p2[1]}`;
  }
  return d;
};
const polar = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
const sector = (cx, cy, r0, r1, a0, a1) => {
  const [x0, y0] = polar(cx, cy, r1, a0), [x1, y1] = polar(cx, cy, r1, a1), [x2, y2] = polar(cx, cy, r0, a1), [x3, y3] = polar(cx, cy, r0, a0);
  return `M${x0},${y0} A${r1},${r1} 0 0 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 0 0 ${x3},${y3}Z`;
};
const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`; };

export function EmptyChart({ children }) {
  return <div className="chart-empty"><span>✧</span><p>{children}</p></div>;
}

/* 1 · Score trend: smooth area with 3-game moving average and hover read-out */
export function TrendArea({ items }) {
  const [hover, setHover] = useState(null);
  if (items.length < 2) return <EmptyChart>Finish two games to draw your score trend.</EmptyChart>;
  const W = 640, H = 250, L = 42, R = 18, T = 20, B = 30;
  const max = Math.max(40, Math.ceil(Math.max(...items.map((i) => i.points)) / 20) * 20);
  const x = (i) => L + (i * (W - L - R)) / (items.length - 1);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const pts = items.map((it, i) => [x(i), y(it.points)]);
  const avg = items.map((_, i) => { const s = items.slice(Math.max(0, i - 2), i + 1); return [x(i), y(s.reduce((a, b) => a + b.points, 0) / s.length)]; });
  const line = smoothPath(pts);
  const area = `${line} L${x(items.length - 1)},${y(0)} L${x(0)},${y(0)}Z`;
  const move = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    setHover(Math.max(0, Math.min(items.length - 1, Math.round(((px - L) / (W - L - R)) * (items.length - 1)))));
  };
  const h = hover === null ? null : items[hover];
  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Points earned in your recent games, with a moving average" className="chart-svg">
        <defs>
          <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--c1)" stopOpacity=".42" /><stop offset="100%" stopColor="var(--c1)" stopOpacity="0" /></linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={L} x2={W - R} y1={y(max * f)} y2={y(max * f)} className="grid-line" /><text x={L - 8} y={y(max * f) + 3} textAnchor="end" className="axis-text">{Math.round(max * f)}</text></g>)}
        <path d={area} fill="url(#trendFill)" className="area-in" />
        <path d={line} pathLength="1" className="draw-line" stroke="var(--c1)" />
        <path d={smoothPath(avg)} pathLength="1" className="draw-line avg" stroke="var(--c2)" />
        {items.map((it, i) => <circle key={i} cx={x(i)} cy={y(it.points)} r={hover === i ? 6 : 4} className={`dot ${it.correct ? "" : "miss"}`} />)}
        {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} className="cross" />}
        {h && (() => { const tx = Math.min(Math.max(x(hover), L + 70), W - R - 70); return (
          <g className="svg-tip" transform={`translate(${tx - 70},${Math.max(4, y(h.points) - 62)})`}><rect width="140" height="48" rx="9" /><text x="10" y="19" className="tip-title">{h.name}</text><text x="10" y="37" className="tip-sub">{h.points} pts · {h.correct ? "cleared" : "missed"}</text></g>); })()}
        <rect x={L} y={T} width={W - L - R} height={H - T - B} fill="transparent" onMouseMove={move} onMouseLeave={() => setHover(null)} onTouchMove={(e) => move(e.touches[0] && { currentTarget: e.currentTarget, clientX: e.touches[0].clientX })} />
        <text x={L} y={H - 8} className="axis-text">oldest</text><text x={W - R} y={H - 8} textAnchor="end" className="axis-text">latest</text>
      </svg>
      <div className="chart-legend"><span><i style={{ background: "var(--c1)" }} /> Points per game</span><span><i style={{ background: "var(--c2)" }} /> 3-game average</span><span><i className="ring" /> Missed</span></div>
    </div>
  );
}

/* 2 · Skill radar */
export function SkillRadar({ scores }) {
  const [hover, setHover] = useState(null);
  const S = 320, c = S / 2, R = 108, n = scores.length;
  const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const poly = scores.map((s, i) => polar(c, c, (R * s.value) / 100, ang(i)).join(",")).join(" ");
  const any = scores.some((s) => s.count);
  return (
    <div className="chart-box radar-box">
      <svg viewBox={`-40 0 ${S + 80} ${S}`} role="img" aria-label="Radar chart of accuracy per skill" className="chart-svg">
        {[25, 50, 75, 100].map((p) => <polygon key={p} points={scores.map((_, i) => polar(c, c, (R * p) / 100, ang(i)).join(",")).join(" ")} className="radar-ring" />)}
        {scores.map((_, i) => <line key={i} x1={c} y1={c} x2={polar(c, c, R, ang(i))[0]} y2={polar(c, c, R, ang(i))[1]} className="grid-line" />)}
        {any && <polygon points={poly} className="radar-shape" style={{ transformOrigin: `${c}px ${c}px` }} />}
        {scores.map((s, i) => { const [px, py] = polar(c, c, (R * s.value) / 100, ang(i)); return <circle key={s.name} cx={px} cy={py} r={hover === i ? 7 : 4.5} className="dot" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />; })}
        {scores.map((s, i) => { const [lx, ly] = polar(c, c, R + 26, ang(i)); return <text key={s.name} x={lx} y={ly} textAnchor="middle" className={`axis-text radar-label ${hover === i ? "hot" : ""}`}><tspan x={lx} dy="-2">{s.name}</tspan><tspan x={lx} dy="13" className="radar-val">{s.count ? `${s.value}%` : "–"}</tspan></text>; })}
      </svg>
      {!any && <p className="chart-hint">Play any game to draw your shape.</p>}
    </div>
  );
}

/* 3 · Activity heatmap (18 weeks) */
export function Heatmap({ history, relaxLog, weeks = 18 }) {
  const { cells, months, max } = useMemo(() => {
    const count = {};
    history.forEach((h) => { const k = dayKey(h.date); count[k] = (count[k] || 0) + 1; });
    relaxLog.forEach((r) => { const k = dayKey(r.date); count[k] = (count[k] || 0) + 1; });
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const start = new Date(today); start.setDate(start.getDate() - ((weeks - 1) * 7 + today.getDay()));
    const out = [], mo = [];
    let lastMonth = -1;
    for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
      const day = new Date(start); day.setDate(start.getDate() + w * 7 + d);
      if (day > today) continue;
      out.push({ w, d, n: count[dayKey(day)] || 0, label: day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) });
      if (d === 0 && day.getMonth() !== lastMonth) { mo.push({ w, name: day.toLocaleDateString(undefined, { month: "short" }) }); lastMonth = day.getMonth(); }
    }
    return { cells: out, months: mo, max: Math.max(1, ...Object.values(count)) };
  }, [history, relaxLog, weeks]);
  const cell = 15, gap = 4, L = 30, T = 20, W = L + weeks * (cell + gap), H = T + 7 * (cell + gap);
  const level = (n) => (n === 0 ? 0 : Math.min(4, Math.ceil((n / max) * 4)));
  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Training activity by day for the last 18 weeks" className="chart-svg heat">
        {months.map((m) => <text key={m.w} x={L + m.w * (cell + gap)} y={11} className="axis-text">{m.name}</text>)}
        {["Mon", "Wed", "Fri"].map((d, i) => <text key={d} x={0} y={T + (i * 2 + 1) * (cell + gap) + 11} className="axis-text">{d}</text>)}
        {cells.map((c) => <rect key={`${c.w}-${c.d}`} x={L + c.w * (cell + gap)} y={T + c.d * (cell + gap)} width={cell} height={cell} rx="4" className={`heat-cell l${level(c.n)}`} style={{ animationDelay: `${c.w * 18}ms` }}><title>{`${c.label}: ${c.n} ${c.n === 1 ? "session" : "sessions"}`}</title></rect>)}
      </svg>
      <div className="chart-legend heat-legend"><span>Less</span>{[0, 1, 2, 3, 4].map((l) => <i key={l} className={`heat-cell l${l}`} />)}<span>More</span></div>
    </div>
  );
}

/* 4 · Level skyline: one tower per game, one block per level */
export function Skyline({ levels }) {
  const [hover, setHover] = useState(null);
  const colW = 46, gap = 14, bh = 15, bg = 3, L = 8, T = 14, B = 44;
  const W = L * 2 + gameList.length * (colW + gap) - gap, H = T + MAX_LEVEL * (bh + bg) + B;
  const cleared = gameList.reduce((a, g) => a + Object.values(levels[g[0]] || {}).filter(Boolean).length, 0);
  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Levels cleared for each game" className="chart-svg skyline">
        {gameList.map((g, gi) => {
          const x0 = L + gi * (colW + gap);
          return (
            <g key={g[0]} onMouseEnter={() => setHover(g[0])} onMouseLeave={() => setHover(null)}>
              {Array.from({ length: MAX_LEVEL }, (_, li) => {
                const stars = (levels[g[0]] || {})[li + 1] || 0;
                const yy = T + (MAX_LEVEL - 1 - li) * (bh + bg);
                return <rect key={li} x={x0} y={yy} width={colW} height={bh} rx="4" className={`block s${stars}`} style={{ animationDelay: `${gi * 40 + li * 35}ms` }}><title>{`${g[1]} · Level ${li + 1}${stars ? ` · ${stars}★` : " · not cleared"}`}</title></rect>;
              })}
              <text x={x0 + colW / 2} y={H - 22} textAnchor="middle" className="sky-icon">{g[3]}</text>
              <text x={x0 + colW / 2} y={H - 5} textAnchor="middle" className={`axis-text ${hover === g[0] ? "hot" : ""}`}>{Object.values(levels[g[0]] || {}).filter(Boolean).length}/{MAX_LEVEL}</text>
            </g>
          );
        })}
      </svg>
      <div className="chart-legend"><span><i className="sw s3" /> 3★</span><span><i className="sw s2" /> 2★</span><span><i className="sw s1" /> 1★</span><span><i className="sw s0" /> Not cleared</span><span className="legend-total">{cleared} of {gameList.length * MAX_LEVEL} levels cleared</span></div>
    </div>
  );
}

/* 5 · 24-hour clock: when you train */
export function ClockChart({ history }) {
  const hours = useMemo(() => { const h = Array(24).fill(0); history.forEach((x) => { h[new Date(x.date).getHours()]++; }); return h; }, [history]);
  const max = Math.max(...hours), peak = hours.indexOf(max);
  const [hover, setHover] = useState(null);
  const S = 320, c = S / 2, r0 = 52, r1 = 112;
  const fmt = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
  const shown = hover ?? (max ? peak : null);
  return (
    <div className="chart-box clock-box">
      <svg viewBox={`0 0 ${S} ${S}`} role="img" aria-label="Number of games played at each hour of the day" className="chart-svg">
        <circle cx={c} cy={c} r={r0 - 6} className="clock-core" />
        {[r0, (r0 + r1) / 2, r1].map((r) => <circle key={r} cx={c} cy={c} r={r} className="radar-ring" fill="none" />)}
        {hours.map((n, h) => {
          const a0 = -Math.PI / 2 + (h * 2 * Math.PI) / 24 + 0.02, a1 = a0 + (2 * Math.PI) / 24 - 0.04;
          const len = max ? (n / max) * (r1 - r0) : 0;
          return (
            <g key={h} onMouseEnter={() => setHover(h)} onMouseLeave={() => setHover(null)}>
              <path d={sector(c, c, r0, r1, a0, a1)} className="clock-track" />
              {n > 0 && <path d={sector(c, c, r0, r0 + Math.max(4, len), a0, a1)} className={`clock-bar ${h === peak ? "peak" : ""}`} style={{ animationDelay: `${h * 25}ms`, transformOrigin: `${c}px ${c}px` }} />}
            </g>
          );
        })}
        {[[0, "12a"], [6, "6a"], [12, "12p"], [18, "6p"]].map(([h, t]) => { const [tx, ty] = polar(c, c, r1 + 17, -Math.PI / 2 + (h * 2 * Math.PI) / 24); return <text key={t} x={tx} y={ty + 3} textAnchor="middle" className="axis-text">{t}</text>; })}
        <text x={c} y={c - 2} textAnchor="middle" className="clock-main">{shown === null ? "–" : fmt(shown)}</text>
        <text x={c} y={c + 16} textAnchor="middle" className="axis-text">{shown === null ? "no data yet" : `${hours[shown]} ${hours[shown] === 1 ? "game" : "games"}`}</text>
      </svg>
    </div>
  );
}

/* 6 · Star donut */
export function StarsDonut({ levels }) {
  const counts = [0, 0, 0, 0];
  gameList.forEach((g) => Object.values(levels[g[0]] || {}).forEach((s) => { if (s > 0) counts[s]++; }));
  const total = gameList.length * MAX_LEVEL, cleared = counts[1] + counts[2] + counts[3];
  const earned = counts[1] + counts[2] * 2 + counts[3] * 3;
  const segs = [["s3", counts[3]], ["s2", counts[2]], ["s1", counts[1]], ["s0", total - cleared]];
  const r = 70, circ = 2 * Math.PI * r;
  let acc = 0;
  return (
    <div className="chart-box donut-box">
      <svg viewBox="0 0 200 200" role="img" aria-label={`${earned} of ${total * 3} stars earned`} className="chart-svg donut">
        {segs.map(([k, v]) => { const len = (v / total) * circ; const el = v > 0 && <circle key={k} cx="100" cy="100" r={r} className={`donut-seg ${k}`} strokeDasharray={`${Math.max(0, len - 3)} ${circ}`} strokeDashoffset={-acc} />; acc += len; return el; })}
        <text x="100" y="98" textAnchor="middle" className="donut-num">{earned}</text>
        <text x="100" y="118" textAnchor="middle" className="axis-text">of {total * 3} stars</text>
      </svg>
      <ul className="donut-list">{[["s3", "★★★", counts[3]], ["s2", "★★", counts[2]], ["s1", "★", counts[1]], ["s0", "Locked or open", total - cleared]].map(([k, l, v]) => <li key={k}><i className={`sw ${k}`} /><span>{l}</span><b>{v}</b></li>)}</ul>
    </div>
  );
}

/* 7 · Calm bubbles: relax minutes over 14 days */
export function CalmBubbles({ relaxLog }) {
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (13 - i));
    const mins = relaxLog.filter((r) => dayKey(r.date) === dayKey(d)).reduce((a, r) => a + r.minutes, 0);
    return { d, mins };
  }), [relaxLog]);
  const max = Math.max(5, ...days.map((x) => x.mins));
  const W = 640, H = 170, L = 28, R = 28, base = 128;
  const x = (i) => L + (i * (W - L - R)) / 13;
  const rad = (m) => (m ? 6 + Math.sqrt(m / max) * 22 : 3);
  const total = days.reduce((a, b) => a + b.mins, 0);
  const wave = smoothPath(days.map((dd, i) => [x(i), base - (dd.mins / max) * 64]));
  if (!total) return <EmptyChart>Finish a Brain Relax session of one minute or more and your calm bubbles will float up here.</EmptyChart>;
  return (
    <div className="chart-box">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Relaxation minutes per day for the last 14 days" className="chart-svg">
        <line x1={L} x2={W - R} y1={base + 28} y2={base + 28} className="grid-line" />
        <path d={wave} className="calm-wave" pathLength="1" />
        {days.map((dd, i) => { const cy = base - (dd.mins / max) * 64; return (
          <g key={i}>
            {dd.mins > 0 && <circle cx={x(i)} cy={cy} r={rad(dd.mins)} className="bubble-ring" style={{ animationDelay: `${i * 120}ms` }} />}
            <circle cx={x(i)} cy={cy} r={rad(dd.mins)} className={`bubble ${dd.mins ? "on" : ""}`} style={{ animationDelay: `${i * 50}ms` }}><title>{`${dd.d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })}: ${dd.mins} min`}</title></circle>
            {dd.mins > 0 && <text x={x(i)} y={cy + 3.5} textAnchor="middle" className="bubble-num">{dd.mins}</text>}
            <text x={x(i)} y={base + 44} textAnchor="middle" className="axis-text">{dd.d.toLocaleDateString(undefined, { weekday: "narrow" })}</text>
          </g>); })}
      </svg>
      <div className="chart-legend"><span>Bubble size = minutes of calm that day</span><span className="legend-total">{total} min in 14 days</span></div>
    </div>
  );
}
