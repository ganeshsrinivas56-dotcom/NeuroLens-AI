import { useEffect, useRef, useState } from "react";
import { languages, moreLanguages, findLanguage } from "../data.js";
import { sortVoices, pickVoice, speakText, detectLang, hasVoiceFor } from "../voice.js";

const nameFromCode = (code) => [...languages, ...moreLanguages].find((l) => l[1].slice(0, 2) === code.slice(0, 2))?.[0] || "";

async function translate(text, target) {
  try {
    const r = await fetch("/api/translate", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, target }) });
    const data = await r.json();
    if (r.ok && data.translation) return { text: data.translation, detected: data.detected || "", via: "Gemini" };
  } catch { /* backend not reachable: use the free fallback below */ }
  const lang = findLanguage(target);
  if (!lang) throw new Error("Start the backend (npm run server) to translate into this language.");
  const sourceCode = detectLang(text);
  const guess = /[ऀ-෿؀-ۿ가-힯぀-ヿ一-鿿]/.test(text) ? sourceCode.slice(0, 2) : "Autodetect";
  const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 450))}&langpair=${guess === "zh" ? "zh-CN" : guess}|${lang[2]}`);
  const data = await r.json();
  const out = data?.responseData?.translatedText;
  if (!out || /MYMEMORY WARNING|INVALID/i.test(out)) throw new Error("Translation is unavailable right now. Start the backend and try again.");
  return { text: out, detected: guess === "Autodetect" ? "" : nameFromCode(guess), via: "MyMemory" };
}

export default function Translator() {
  const [input, setInput] = useState("");
  const [to, setTo] = useState("Hindi");
  const [other, setOther] = useState("");
  const [output, setOutput] = useState("");
  const [detected, setDetected] = useState("");
  const [via, setVia] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [copied, setCopied] = useState(false);
  const [listening, setListening] = useState(false);
  const [micLang, setMicLang] = useState("English");
  const [voices, setVoices] = useState([]);
  const recRef = useRef(null);
  const reqId = useRef(0);
  const runRef = useRef(null);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return undefined;
    const load = () => setVoices(sortVoices(window.speechSynthesis.getVoices()));
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, []);
  useEffect(() => () => { recRef.current?.stop(); window.speechSynthesis?.cancel(); }, []);

  useEffect(() => {
    runRef.current = async (text, target) => {
      const id = ++reqId.current;
      setBusy(true); setErr(""); setCopied(false);
      try {
        const res = await translate(text, target);
        if (id !== reqId.current) return;
        setOutput(res.text); setDetected(res.detected); setVia(res.via);
      } catch (e) { if (id === reqId.current) { setErr(e.message); setOutput(""); } }
      finally { if (id === reqId.current) setBusy(false); }
    };
  });

  // Translate automatically shortly after you stop typing, or when you pick another language.
  useEffect(() => {
    const text = input.trim();
    if (!text) return undefined;
    const t = setTimeout(() => runRef.current(text, to), 800);
    return () => clearTimeout(t);
  }, [input, to]);

  const onInput = (v) => { setInput(v); if (!v.trim()) { reqId.current++; setOutput(""); setDetected(""); setBusy(false); setErr(""); } };
  const pick = (name) => { setTo(name); setOther(""); };
  const applyOther = (v) => { setOther(v); const found = findLanguage(v); if (found) setTo(found[0]); else if (v.trim().length >= 3) setTo(v.trim()); };

  const speak = (text, code) => speakText(text, { voices, voice: pickVoice(voices, code), lang: code, rate: 0.92 });
  const targetCode = (findLanguage(to) || [0, "en-IN"])[1];
  const sourceCode = detected && findLanguage(detected) ? findLanguage(detected)[1] : detectLang(input);
  const missingVoice = voices.length > 0 && output && !hasVoiceFor(voices, targetCode);

  const mic = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setErr("Voice input needs Chrome or Edge."); return; }
    if (listening) { recRef.current?.stop(); return; }
    const rec = new SR();
    rec.lang = findLanguage(micLang)[1]; rec.interimResults = false;
    rec.onresult = (e) => onInput(e.results[0][0].transcript);
    rec.onerror = () => setListening(false); rec.onend = () => setListening(false);
    recRef.current = rec; setErr(""); setListening(true); rec.start();
  };
  const copy = async () => { try { await navigator.clipboard.writeText(output); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { setErr("Copy is blocked by your browser."); } };

  return (
    <section className="translator">
      <div className="translator-head"><div><span className="top-eyebrow">TRANSLATOR</span><h2>Type or speak in any language</h2></div>{detected && <span className="translator-badge">✓ Detected: {detected}</span>}</div>

      <div className={`tr-box ${listening ? "live" : ""}`}>
        <textarea value={input} maxLength={2000} onChange={(e) => onInput(e.target.value)} placeholder="Write or speak anything. For example: ನಾನು ನಾಳೆ ಬರುತ್ತೇನೆ · 今日はいい天気ですね · Where is the station?" aria-label="Text to translate" />
        <div className="tr-tools">
          <button className={`tr-mic ${listening ? "on" : ""}`} onClick={mic}>{listening ? "■ Stop" : "🎙 Speak"}</button>
          <select value={micLang} onChange={(e) => setMicLang(e.target.value)} aria-label="Language you will speak">{languages.map((l) => <option key={l[0]} value={l[0]}>{l[0]}</option>)}</select>
          <button onClick={() => speak(input, sourceCode)} disabled={!input.trim()}>🔊 Listen</button>
          {input && <button onClick={() => onInput("")}>✕ Clear</button>}
        </div>
      </div>

      <p className="tr-label">Translate into</p>
      <div className="tr-chips-lang" role="group" aria-label="Target language">
        {languages.map(([n, , , native]) => <button key={n} className={to === n ? "active" : ""} onClick={() => pick(n)}><b>{native}</b><small>{n}</small></button>)}
      </div>
      <label className="tr-other">Any other language
        <input list="tr-langs" value={other} onChange={(e) => applyOther(e.target.value)} placeholder="Type a language, e.g. Marathi, German, Swahili…" />
        <datalist id="tr-langs">{moreLanguages.map((l) => <option key={l[0]} value={l[0]} />)}</datalist>
      </label>

      <div className={`tr-result ${busy ? "busy" : ""}`}>
        <div className="tr-result-head"><span>{to}</span>{via && output && !busy && <small>via {via}</small>}</div>
        <div className="tr-output" lang={targetCode}>{busy ? <span className="tr-shimmer" /> : output ? <span key={output} className="tr-pop">{output}</span> : <em>{input.trim() ? "Translating…" : "Your translation appears here automatically."}</em>}</div>
        <div className="tr-tools"><button onClick={() => speak(output, targetCode)} disabled={!output}>🔊 Listen in {to}</button><button onClick={copy} disabled={!output}>{copied ? "✓ Copied" : "⧉ Copy"}</button></div>
        {missingVoice && <p className="micro-note warn">This device has no {to} voice installed, so Listen may sound wrong. In Windows, add it under Settings → Time &amp; language → Speech.</p>}
      </div>
      {err && <p className="auth-error" role="alert">{err}</p>}
    </section>
  );
}
