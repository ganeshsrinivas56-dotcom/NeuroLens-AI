import { useEffect, useRef } from "react";

const MODES = {
  idle: { color: [183, 156, 255], spin: 0.25, pulse: 0.02, link: 0.62 },
  listening: { color: [111, 216, 238], spin: 0.5, pulse: 0.07, link: 0.7 },
  thinking: { color: [255, 211, 106], spin: 2.4, pulse: 0.04, link: 0.78 },
  speaking: { color: [255, 155, 209], spin: 0.7, pulse: 0.11, link: 0.7 },
};
const N = 150;
const points = Array.from({ length: N }, (_, i) => {
  const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i;
  return [Math.cos(th) * r, y, Math.sin(th) * r];
});

/* A rotating neural sphere. Its colour, speed and pulse follow the assistant's state. */
export default function NeuralOrb({ mode = "idle", size = 260 }) {
  const ref = useRef(null);
  const modeRef = useRef(mode);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext("2d");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = size * dpr; canvas.height = size * dpr;
    ctx.scale(dpr, dpr);
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf, angle = 0, last = performance.now(), color = [...MODES.idle.color], spin = 0.25, pulse = 0.02;
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now;
      const m = MODES[modeRef.current] || MODES.idle;
      color = color.map((c, i) => c + (m.color[i] - c) * 0.08);
      spin += (m.spin - spin) * 0.05; pulse += (m.pulse - pulse) * 0.06;
      angle += dt * spin;
      const R = size * 0.34 * (1 + pulse * Math.sin(t * (modeRef.current === "speaking" ? 9 : 3.2)) * (modeRef.current === "speaking" ? Math.abs(Math.sin(t * 1.7)) + 0.3 : 1));
      const cx = size / 2, cy = size / 2, ca = Math.cos(angle), sa = Math.sin(angle), tilt = 0.35, ct = Math.cos(tilt), st = Math.sin(tilt);
      const [r, g, b] = color.map(Math.round);
      ctx.clearRect(0, 0, size, size);
      const glow = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, size * 0.5);
      glow.addColorStop(0, `rgba(${r},${g},${b},.22)`); glow.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = glow; ctx.fillRect(0, 0, size, size);
      if (modeRef.current === "listening") {
        for (let k = 0; k < 3; k++) { const p = (t * 0.7 + k / 3) % 1; ctx.strokeStyle = `rgba(${r},${g},${b},${0.5 * (1 - p)})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, R * (1.05 + p * 0.65), 0, 7); ctx.stroke(); }
      }
      const proj = points.map(([x, y, z]) => {
        const jx = modeRef.current === "thinking" ? Math.sin(t * 6 + y * 9) * 0.05 : 0;
        const rx = (x + jx) * ca + z * sa, rz = -(x + jx) * sa + z * ca;
        const ry = y * ct - rz * st, rz2 = y * st + rz * ct;
        const s = 1 / (1.9 - rz2 * 0.55);
        return { x: cx + rx * R * s * 1.55, y: cy + ry * R * s * 1.55, z: rz2, s, wx: rx, wy: ry, wz: rz2 };
      });
      ctx.lineWidth = 0.7;
      const thr = m.link * m.link * 0.55;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const a = proj[i], c = proj[j], dx = a.wx - c.wx, dy = a.wy - c.wy, dz = a.wz - c.wz, d = dx * dx + dy * dy + dz * dz;
        if (d < thr * 0.22) { const al = (1 - d / (thr * 0.22)) * 0.4 * ((a.z + c.z + 2) / 4 + 0.2); ctx.strokeStyle = `rgba(${r},${g},${b},${al})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
      }
      proj.forEach((p) => { ctx.fillStyle = `rgba(${r},${g},${b},${0.35 + (p.z + 1) * 0.32})`; ctx.beginPath(); ctx.arc(p.x, p.y, 1 + p.s * 1.7 + (p.z + 1) * 0.5, 0, 7); ctx.fill(); });
      if (!reduce) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [size]);
  return <canvas ref={ref} className="neural-orb" style={{ width: size, height: size }} aria-hidden="true" />;
}
