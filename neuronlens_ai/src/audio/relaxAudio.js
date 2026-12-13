// Locally generated audio for Brain Relax. No audio files are used or downloaded.
// Two independent buses: the scene melody, and the ambient sound mixer.

const TRACKS = {
  breath:   { scale:[261.63,293.66,349.23,392,440], chords:[[130.81,164.81,196],[146.83,174.61,220],[116.54,146.83,174.61]], wave:"sine", interval:2200, texture:"pulse", filter:1300, volume:.88, shimmer:true },
  meditate: { scale:[220,261.63,293.66,329.63,392], chords:[[110,130.81,164.81],[98,123.47,146.83],[130.81,155.56,196]], wave:"triangle", interval:3000, texture:"bowl", filter:1800, volume:.9, shimmer:true },
  rain:     { scale:[293.66,329.63,349.23,392,440], chords:[[146.83,174.61,220],[130.81,164.81,196],[164.81,196,246.94]], wave:"triangle", interval:1850, texture:"rain", filter:950, volume:.94 },
  ocean:    { scale:[196,220,261.63,293.66,329.63], chords:[[98,123.47,146.83],[110,130.81,164.81],[87.31,110,130.81]], wave:"sine", interval:3400, texture:"ocean", filter:700, volume:.96 },
  forest:   { scale:[293.66,349.23,392,440,523.25], chords:[[146.83,174.61,220],[130.81,164.81,196],[164.81,196,246.94]], wave:"triangle", interval:2050, texture:"birds", filter:2200, volume:.9, shimmer:true },
  sleep:    { scale:[174.61,196,220,261.63,293.66], chords:[[87.31,110,130.81],[82.41,98,123.47],[98,116.54,146.83]], wave:"sine", interval:3900, texture:"soft", filter:650, volume:.82 },
  ground:   { scale:[261.63,311.13,349.23,392,466.16], chords:[[130.81,155.56,196],[116.54,146.83,174.61],[155.56,185,233.08]], wave:"triangle", interval:2450, texture:"handpan", filter:1500, volume:.92 },
  visual:   { scale:[329.63,392,440,493.88,587.33], chords:[[164.81,196,246.94],[146.83,174.61,220],[185,220,261.63]], wave:"sine", interval:1650, texture:"sparkle", filter:2400, volume:.9, shimmer:true },
};

export function createEngine() {
  const s = { ctx: null, melodyGain: null, mixGain: null, nodes: [], timer: null, cleanup: null, index: 0, target: 0.9, layers: {}, noise: {} };

  const ensure = async () => {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return false;
    if (!s.ctx) {
      s.ctx = new Ctx();
      s.melodyGain = s.ctx.createGain(); s.melodyGain.gain.value = 0; s.melodyGain.connect(s.ctx.destination);
      s.mixGain = s.ctx.createGain(); s.mixGain.gain.value = 0.7; s.mixGain.connect(s.ctx.destination);
    }
    await s.ctx.resume();
    return true;
  };

  /* ---------- scene melody ---------- */
  const killNodes = () => { s.nodes.forEach((n) => { try { n.stop?.(); n.disconnect?.(); } catch { /* already stopped */ } }); s.nodes = []; };
  const stopMelody = () => {
    if (s.timer) clearInterval(s.timer);
    s.timer = null;
    if (s.melodyGain && s.ctx) { const now = s.ctx.currentTime; s.melodyGain.gain.cancelScheduledValues(now); s.melodyGain.gain.setTargetAtTime(0, now, 0.42); }
    clearTimeout(s.cleanup);
    s.cleanup = setTimeout(killNodes, 1800);
  };
  const setMelodyVolume = (v) => { if (s.melodyGain && s.ctx) s.melodyGain.gain.setTargetAtTime(s.target * v, s.ctx.currentTime, 0.18); };

  const startMelody = async (key, volume) => {
    if (!(await ensure())) return false;
    clearTimeout(s.cleanup); killNodes();
    if (s.timer) clearInterval(s.timer);
    s.index = 0;
    const track = TRACKS[key] || TRACKS.meditate, ctx = s.ctx, out = s.melodyGain;
    s.target = track.volume;
    const now = ctx.currentTime;
    out.gain.cancelScheduledValues(now); out.gain.setValueAtTime(out.gain.value, now);
    out.gain.linearRampToValueAtTime(s.target * volume, now + 1.8);
    const tone = (frequency, when, duration, amplitude, type = track.wave, cutoff = track.filter, detune = 0) => {
      const osc = ctx.createOscillator(), env = ctx.createGain(), filter = ctx.createBiquadFilter();
      osc.type = type; osc.frequency.setValueAtTime(frequency, when); osc.detune.setValueAtTime(detune, when);
      filter.type = "lowpass"; filter.frequency.setValueAtTime(cutoff, when); filter.Q.value = 0.55;
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0002, amplitude), when + Math.min(0.55, duration * 0.22));
      env.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      osc.connect(filter); filter.connect(env); env.connect(out);
      osc.start(when); osc.stop(when + duration + 0.04);
    };
    track.chords[0].forEach((freq, i) => {
      const osc = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      osc.type = "sine"; osc.frequency.value = freq; osc.detune.value = (i - 1) * 3;
      f.type = "lowpass"; f.frequency.value = track.filter; g.gain.value = [0.075, 0.045, 0.025][i];
      osc.connect(f); f.connect(g); g.connect(out); osc.start(); s.nodes.push(osc);
    });
    if (["rain", "ocean", "birds", "soft"].includes(track.texture)) {
      const kind = track.texture, length = ctx.sampleRate * 3, buffer = ctx.createBuffer(1, length, ctx.sampleRate), data = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        if (kind === "rain") data[i] = white * 0.18;
        else if (kind === "ocean") { last = last * 0.985 + white * 0.015; data[i] = last * 2.8; }
        else if (kind === "birds") data[i] = white * 0.025;
        else data[i] = white * 0.012;
      }
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buffer; src.loop = true; filter.type = "bandpass";
      filter.frequency.value = kind === "rain" ? 1050 : kind === "ocean" ? 330 : kind === "birds" ? 1900 : 240;
      filter.Q.value = kind === "ocean" ? 0.35 : kind === "birds" ? 0.7 : 0.25;
      g.gain.value = kind === "rain" ? 0.105 : kind === "ocean" ? 0.24 : kind === "birds" ? 0.045 : 0.12;
      src.connect(filter); filter.connect(g); g.connect(out); src.start(); s.nodes.push(src);
    }
    const play = () => {
      const t = ctx.currentTime, step = s.index, note = track.scale[step % track.scale.length];
      const chord = track.chords[Math.floor(step / track.scale.length) % track.chords.length];
      chord.forEach((freq, i) => tone(freq, t + i * 0.035, (track.interval / 1000) * 2.15, [0.105, 0.065, 0.04][i], "sine", track.filter));
      const duration = (track.interval / 1000) * 1.45, pick2 = track.scale[(step + 2) % track.scale.length];
      switch (track.texture) {
        case "bowl": tone(note, t + 0.12, duration, 0.2, "sine", 2300); tone(note * 2.01, t + 0.13, duration * 0.8, 0.045, "sine", 3000, 2); tone(note * 3.02, t + 0.18, duration * 0.65, 0.018, "sine", 3400, -2); break;
        case "handpan": tone(note, t + 0.08, 1.35, 0.22, "triangle", 1700); tone(note * 1.5, t + 0.16, 1.05, 0.055, "sine", 2100); tone(pick2, t + 0.72, 1.1, 0.09, "triangle", 1300); break;
        case "sparkle": tone(note * 2, t + 0.02, 1.3, 0.12, "sine", 3200); tone(pick2 * 2, t + 0.38, 1.1, 0.075, "sine", 3400); tone(note, t + 0.72, 1.6, 0.1, "triangle", 1900); break;
        case "rain": tone(note, t + 0.12, 1.7, 0.12, "triangle", 1200); tone(track.scale[(step + 1) % track.scale.length], t + 0.75, 1.4, 0.075, "sine", 1400); break;
        case "ocean": tone(note, t + 0.2, 2.8, 0.12, "sine", 850); tone(note * 0.5, t + 0.1, 3.2, 0.09, "sine", 500); break;
        case "birds": tone(note, t + 0.05, 1.25, 0.15, "triangle", 2300); if (step % 2 === 0) { tone(note * 2.4, t + 0.42, 0.42, 0.035, "sine", 3600); tone(note * 2.1, t + 0.88, 0.55, 0.025, "sine", 3200); } break;
        case "pulse": tone(note, t + 0.05, 1.4, 0.19, "sine", 1500); tone(pick2, t + 0.82, 1.3, 0.095, "sine", 1300); break;
        case "soft": tone(note, t + 0.18, 2.5, 0.11, "sine", 700); break;
        default: tone(note, t + 0.08, duration, 0.17, track.wave, track.filter); tone(pick2, t + 0.62, duration * 0.8, 0.075, "sine", track.filter);
      }
      if (track.shimmer && step % 2 === 0) tone(note * 2, t + 0.3, 1.4, 0.022, "sine", 3200, 4);
      s.index++;
    };
    play();
    s.timer = setInterval(play, track.interval);
    return true;
  };

  /* ---------- ambient mixer ---------- */
  const noiseBuf = (type) => {
    if (s.noise[type]) return s.noise[type];
    const ctx = s.ctx, len = ctx.sampleRate * 4, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0, peak = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === "white") d[i] = w;
      else if (type === "pink") { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = b0 + b1 + b2 + w * 0.1848; }
      else { last = (last + 0.02 * w) / 1.02; d[i] = last; }
      peak = Math.max(peak, Math.abs(d[i]));
    }
    for (let i = 0; i < len; i++) d[i] /= peak;
    s.noise[type] = buf;
    return buf;
  };

  const buildLayer = (id, out) => {
    const ctx = s.ctx, nodes = [], timers = [];
    const track = (n) => { nodes.push(n); return n; };
    const noise = (type) => { const b = track(ctx.createBufferSource()); b.buffer = noiseBuf(type); b.loop = true; b.loopStart = Math.random() * 2; b.start(); return b; };
    const filt = (type, freq, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; };
    const gain = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const lfo = (freq, depth, param, type = "sine") => { const o = track(ctx.createOscillator()); const g = gain(depth); o.type = type; o.frequency.value = freq; o.connect(g); g.connect(param); o.start(); return o; };
    const chain = (...list) => list.reduce((a, b) => { a.connect(b); return b; });

    if (id === "rain") { chain(noise("white"), filt("highpass", 700), filt("lowpass", 7500), gain(0.32), out); }
    else if (id === "ocean") { const sw = gain(0.55); chain(noise("brown"), filt("lowpass", 650), sw, gain(1.5), out); lfo(0.11, 0.4, sw.gain); }
    else if (id === "wind") { const f = filt("bandpass", 520, 0.6), sw = gain(0.6); chain(noise("pink"), f, sw, gain(1.2), out); lfo(0.08, 260, f.frequency); lfo(0.05, 0.28, sw.gain); }
    else if (id === "stream") { const f = filt("bandpass", 1900, 0.9); chain(noise("pink"), f, gain(0.5), out); lfo(2.7, 320, f.frequency); lfo(4.3, 210, f.frequency); }
    else if (id === "brown") { const g = gain(0.5); [55, 82.41, 110].forEach((fr, i) => { const o = track(ctx.createOscillator()); o.type = "sine"; o.frequency.value = fr; const og = gain([0.5, 0.3, 0.12][i]); o.connect(og); og.connect(g); o.start(); }); chain(g, filt("lowpass", 240), out); lfo(0.07, 0.15, g.gain); }
    else if (id === "fire") {
      chain(noise("brown"), filt("lowpass", 800), gain(1.1), out);
      const crackle = () => {
        const b = ctx.createBufferSource(); b.buffer = noiseBuf("white"); const f = filt("highpass", 1800 + Math.random() * 2500), e = gain(0);
        const t = ctx.currentTime; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.12 + Math.random() * 0.4, t + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.03 + Math.random() * 0.05);
        chain(b, f, e, out); b.start(t, Math.random() * 3, 0.12);
        timers.push(setTimeout(crackle, 60 + Math.random() * 420));
      };
      crackle();
    } else if (id === "birds") {
      const chirp = () => {
        const t0 = ctx.currentTime, base = 2200 + Math.random() * 2000, notes = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < notes; i++) {
          const o = ctx.createOscillator(), e = gain(0), t = t0 + i * 0.13;
          o.type = "sine"; o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (0.75 + Math.random() * 0.8), t + 0.09);
          e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.1, t + 0.02); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
          chain(o, e, out); o.start(t); o.stop(t + 0.13);
        }
        timers.push(setTimeout(chirp, 900 + Math.random() * 3200));
      };
      chirp();
    } else if (id === "night") {
      [[4200, 12, 0.07], [4650, 9.5, 0.05]].forEach(([fr, rate, v]) => {
        const o = track(ctx.createOscillator()), am = gain(v / 2); o.type = "sine"; o.frequency.value = fr;
        chain(o, am, out); o.start(); lfo(rate, v / 2, am.gain, "square");
      });
    }
    return { nodes, timers };
  };

  const setLayer = async (id, on, vol) => {
    const cur = s.layers[id];
    if (on) {
      if (!(await ensure())) return false;
      if (!cur) {
        const g = s.ctx.createGain(); g.gain.value = 0; g.connect(s.mixGain);
        const built = buildLayer(id, g);
        s.layers[id] = { ...built, g };
        g.gain.setTargetAtTime(vol, s.ctx.currentTime, 0.6);
      } else cur.g.gain.setTargetAtTime(vol, s.ctx.currentTime, 0.15);
    } else if (cur) {
      cur.g.gain.setTargetAtTime(0, s.ctx.currentTime, 0.3);
      cur.timers.forEach(clearTimeout);
      delete s.layers[id];
      setTimeout(() => { cur.nodes.forEach((n) => { try { n.stop?.(); n.disconnect?.(); } catch { /* ok */ } }); cur.g.disconnect(); }, 1500);
    }
    return true;
  };
  const setMaster = (v) => { if (s.mixGain && s.ctx) s.mixGain.gain.setTargetAtTime(v, s.ctx.currentTime, 0.15); };

  const dispose = () => {
    if (s.timer) clearInterval(s.timer);
    clearTimeout(s.cleanup);
    Object.values(s.layers).forEach((l) => l.timers.forEach(clearTimeout));
    killNodes();
    Object.values(s.layers).forEach((l) => l.nodes.forEach((n) => { try { n.stop?.(); } catch { /* ok */ } }));
    s.layers = {};
    if (s.ctx) s.ctx.close();
    s.ctx = null; s.noise = {}; s.melodyGain = null; s.mixGain = null;
  };

  return { startMelody, stopMelody, setMelodyVolume, setLayer, setMaster, dispose, supported: () => !!(window.AudioContext || window.webkitAudioContext) };
}
