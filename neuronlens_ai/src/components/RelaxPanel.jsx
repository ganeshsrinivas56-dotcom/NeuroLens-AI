import { useCallback, useEffect, useRef, useState } from "react";
import { relaxList, relaxCopy, soundLayers } from "../data.js";
import { createEngine } from "../audio/relaxAudio.js";

const PRESETS = [
  { name: "Rainy cabin", icon: "🏠", mix: { rain: 0.7, fire: 0.5, wind: 0.2 } },
  { name: "Seaside", icon: "🏖️", mix: { ocean: 0.75, birds: 0.3, wind: 0.3 } },
  { name: "Forest morning", icon: "🌄", mix: { birds: 0.6, stream: 0.5, wind: 0.2 } },
  { name: "Night camp", icon: "⛺", mix: { night: 0.55, fire: 0.5, wind: 0.15 } },
  { name: "Deep sleep", icon: "😴", mix: { brown: 0.6, rain: 0.3 } },
];
const SLEEP_OPTIONS = [0, 5, 10, 15, 30, 45];
const emptyMix = () => Object.fromEntries(soundLayers.map((l) => [l.id, { on: false, vol: 0.5 }]));
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function RelaxPanel({ onSession }) {
  const [engine] = useState(() => createEngine());

  const [selected, setSelected] = useState("breath");
  const [breathing, setBreathing] = useState(false);
  const [phase, setPhase] = useState("Breathe in");
  const [count, setCount] = useState(4);
  const [melodyOn, setMelodyOn] = useState(false);
  const [melodyVol, setMelodyVol] = useState(0.9);
  const [mix, setMix] = useState(emptyMix);
  const [master, setMaster] = useState(0.7);
  const [sleepMin, setSleepMin] = useState(0);
  const [secs, setSecs] = useState(0);
  const [notice, setNotice] = useState("");
  const secsRef = useRef(0);
  const sessionCb = useRef(onSession);
  const selectedRef = useRef(selected);
  const sleepRef = useRef(0);
  const stopRef = useRef(() => {});
  useEffect(() => { sessionCb.current = onSession; selectedRef.current = selected; sleepRef.current = sleepMin; });

  const anyMix = Object.values(mix).some((m) => m.on);
  const active = melodyOn || breathing || anyMix;

  // Breathing guide cycle (4-4-4-2)
  useEffect(() => {
    if (!breathing) return undefined;
    const phases = [["Breathe in", 4], ["Hold", 4], ["Breathe out", 4], ["Rest", 2]];
    let idx = 0, remaining = phases[0][1];
    const timer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) { idx = (idx + 1) % phases.length; remaining = phases[idx][1]; setPhase(phases[idx][0]); }
      setCount(remaining);
    }, 1000);
    return () => clearInterval(timer);
  }, [breathing]);

  // Session clock, running while anything is playing
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => {
      secsRef.current += 1; setSecs(secsRef.current);
      if (sleepRef.current && secsRef.current >= sleepRef.current * 60) { stopRef.current(); setNotice("Sleep timer finished. Sweet dreams."); }
    }, 1000);
    return () => clearInterval(id);
  }, [active]);

  const flush = useCallback(() => {
    const minutes = Math.floor(secsRef.current / 60);
    if (minutes >= 1) sessionCb.current({ minutes, scene: selectedRef.current });
    secsRef.current = 0; setSecs(0);
  }, []);
  const wasActive = useRef(false);
  useEffect(() => { if (wasActive.current && !active) flush(); wasActive.current = active; }, [active, flush]);
  useEffect(() => () => { flush(); engine.dispose(); }, [engine, flush]);

  // Keep the audio mixer in step with the UI
  useEffect(() => { soundLayers.forEach((l) => engine.setLayer(l.id, mix[l.id].on, mix[l.id].vol)); }, [mix, engine]);
  useEffect(() => { engine.setMaster(master); }, [master, engine]);

  const stopAll = useCallback(() => {
    engine.stopMelody(); setMelodyOn(false); setBreathing(false); setMix(emptyMix());
  }, [engine]);

  useEffect(() => { stopRef.current = stopAll; }, [stopAll]);

  const startMelody = async () => {
    const ok = await engine.startMelody(selected, melodyVol);
    if (!ok) { setNotice("Audio is not supported in this browser."); return false; }
    setMelodyOn(true); setNotice(""); return true;
  };
  const stopMelody = () => { engine.stopMelody(); setMelodyOn(false); };
  const choose = (id) => { stopMelody(); setBreathing(false); setSelected(id); };
  const toggleMain = async () => {
    if (selected === "breath") {
      if (breathing) { setBreathing(false); stopMelody(); } else { setPhase("Breathe in"); setCount(4); setBreathing(true); await startMelody(); }
    } else if (melodyOn) stopMelody(); else await startMelody();
  };
  const toggleLayer = (id) => setMix((m) => ({ ...m, [id]: { ...m[id], on: !m[id].on } }));
  const setVol = (id, vol) => setMix((m) => ({ ...m, [id]: { on: vol > 0 ? true : m[id].on, vol } }));
  const applyPreset = (p) => { setMix(() => { const next = emptyMix(); Object.entries(p.mix).forEach(([id, vol]) => { next[id] = { on: true, vol }; }); return next; }); setNotice(`${p.name} is playing.`); };

  const current = relaxList.find((x) => x[0] === selected);
  const playing = selected === "breath" ? breathing : melodyOn;
  const sleepLeft = sleepMin && active ? Math.max(0, sleepMin * 60 - secs) : 0;

  return (
    <section className="panel relax-panel">
      <div className="panel-heading"><div className="large-icon blue">☁</div><div><h2>Find your calm</h2><p>Choose a gentle activity, then layer your own soundscape.</p></div>{active && <span className="status-pill live"><i /> Session {clock(secs)}</span>}</div>
      <div className="relax-grid">{relaxList.map(([id, name, desc, icon]) => <button key={id} className={`relax-tile ${selected === id ? "selected" : ""}`} onClick={() => choose(id)}><span>{icon}</span><div><strong>{name}</strong><p>{desc}</p></div><b>↗</b></button>)}</div>

      <div className={`relax-stage scene-${selected}`}>
        <div className={`relax-scene-art art-${selected}`} aria-hidden="true">
          {selected === "breath" && <><span className="breath-halo" /><span className="breath-halo halo-two" /><span className="scene-symbol">🌬️</span></>}
          {selected === "meditate" && <><span className="meditate-aura" /><span className="scene-symbol">🧘</span><span className="meditate-star star-one">✦</span><span className="meditate-star star-two">✧</span></>}
          {selected === "rain" && <><span className="rain-cloud">☁</span>{Array.from({ length: 18 }, (_, i) => <i key={i} className="rain-drop" style={{ "--drop": i }} />)}<span className="rain-ground" /></>}
          {selected === "ocean" && <><span className="ocean-moon">☾</span><span className="ocean-wave wave-one" /><span className="ocean-wave wave-two" /><span className="ocean-wave wave-three" /></>}
          {selected === "forest" && <><span className="forest-sun" /><span className="forest-tree tree-one">♠</span><span className="forest-tree tree-two">♠</span><span className="forest-tree tree-three">♠</span>{Array.from({ length: 7 }, (_, i) => <i key={i} className="forest-leaf" style={{ "--leaf": i }} />)}</>}
          {selected === "sleep" && <><span className="sleep-moon">☾</span><span className="sleep-star s1">✦</span><span className="sleep-star s2">✧</span><span className="sleep-star s3">·</span><span className="sleep-cloud">☁</span></>}
          {selected === "ground" && <><span className="ground-orbit orbit-one" /><span className="ground-orbit orbit-two" /><span className="scene-symbol">🪷</span><span className="ground-dot dot-one" /><span className="ground-dot dot-two" /><span className="ground-dot dot-three" /></>}
          {selected === "visual" && <><span className="visual-ring ring-one" /><span className="visual-ring ring-two" /><span className="visual-ring ring-three" /><span className="scene-symbol">✧</span></>}
        </div>
        <div className={`breathing-circle ${active ? "breathing" : ""} ${selected === "visual" ? "visual-pulse" : ""}`}><span>{current[3]}</span><strong>{selected === "breath" ? (breathing ? phase : "Relax") : playing ? "Be present" : "Pause"}</strong>{selected === "breath" && breathing && <small>{count}s</small>}</div>
        <div className="relax-stage-copy">
          <span className="welcome-tag">YOUR RESET MOMENT</span>
          <h2>{current[1]}</h2>
          <p>{relaxCopy[selected]}</p>
          <button className="primary-btn" onClick={toggleMain}>{selected === "breath" ? (breathing ? "Stop guide and melody" : "Start guide and melody") : playing ? "Pause melody" : "Get started · play melody"}</button>
          <div className="music-volume"><label htmlFor="relax-volume">♫ Melody volume · {Math.round(melodyVol * 100)}%</label><input id="relax-volume" type="range" min="0" max="1" step="0.02" value={melodyVol} onChange={(e) => { const v = Number(e.target.value); setMelodyVol(v); engine.setMelodyVolume(v); }} /></div>
          <p className="exercise-note">{selected === "breath" ? "Rhythm · 4 s in · 4 hold · 4 out · 2 rest" : active ? `Session time · ${clock(secs)}` : "Press get started to hear this scene's original melody."}</p>
        </div>
      </div>

      <div className="mixer">
        <div className="mixer-head">
          <div><span className="top-eyebrow">SOUND MIXER</span><h3>Build your own soundscape</h3><p>Layer ambient sounds with any scene. Everything is generated on your device.</p></div>
          <div className="mixer-tools">
            <label className="sleep-timer">⏲ Sleep timer
              <select value={sleepMin} onChange={(e) => setSleepMin(Number(e.target.value))}>{SLEEP_OPTIONS.map((m) => <option key={m} value={m}>{m ? `${m} min` : "Off"}</option>)}</select>
            </label>
            {active && <button className="secondary-btn mix-stop" onClick={stopAll}>■ Stop all</button>}
          </div>
        </div>
        <div className="mix-presets">{PRESETS.map((p) => <button key={p.name} onClick={() => applyPreset(p)}><span>{p.icon}</span>{p.name}</button>)}</div>
        <div className="mix-grid">
          {soundLayers.map((l) => {
            const m = mix[l.id];
            return (
              <div key={l.id} className={`mix-card ${m.on ? "on" : ""}`} style={{ "--vol": m.vol }}>
                <button className="mix-toggle" aria-pressed={m.on} onClick={() => toggleLayer(l.id)} aria-label={`${m.on ? "Turn off" : "Turn on"} ${l.name}`}>
                  <span className="mix-icon">{l.icon}</span>
                  <strong>{l.name}</strong>
                  <span className="eq" aria-hidden="true"><i /><i /><i /><i /></span>
                </button>
                <input type="range" min="0" max="1" step="0.02" value={m.vol} onChange={(e) => setVol(l.id, Number(e.target.value))} aria-label={`${l.name} volume`} />
              </div>
            );
          })}
        </div>
        <div className="mix-foot">
          <label className="music-volume"><span>🔊 Master volume · {Math.round(master * 100)}%</span><input type="range" min="0" max="1" step="0.02" value={master} onChange={(e) => setMaster(Number(e.target.value))} /></label>
          <span className="mix-status">{notice || (sleepLeft ? `Fading out in ${clock(sleepLeft)}` : anyMix ? "Mixing live. Move a slider to change a layer." : "Pick a preset or turn on a layer.")}</span>
        </div>
      </div>
      <p className="micro-note">Sessions of one minute or longer count toward your relax minutes and appear in My Progress.</p>
    </section>
  );
}
