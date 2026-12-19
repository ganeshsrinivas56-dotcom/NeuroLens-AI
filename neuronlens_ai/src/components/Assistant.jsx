import { useEffect, useRef, useState } from "react";
import NeuralOrb from "./NeuralOrb.jsx";
import { sortVoices, pickVoice, hasIndianVoice, speakText, normLang, detectLang } from "../voice.js";
import { languages } from "../data.js";

const SAMPLE = { "en-IN": "Hello! I am your NeuroLens assistant.", "hi-IN": "नमस्ते! मैं आपका न्यूरोलेंस सहायक हूँ।", "te-IN": "నమస్కారం! నేను మీ న్యూరోలెన్స్ సహాయకుడిని.", "ta-IN": "வணக்கம்! நான் உங்கள் நியூரோலென்ஸ் உதவியாளர்.", "ml-IN": "നമസ്കാരം! ഞാൻ നിങ്ങളുടെ ന്യൂറോലെൻസ് സഹായിയാണ്.", "kn-IN": "ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ ನ್ಯೂರೋಲೆನ್ಸ್ ಸಹಾಯಕ.", "bn-IN": "নমস্কার! আমি আপনার নিউরোলেন্স সহকারী।", "ko-KR": "안녕하세요! 저는 뉴로렌즈 도우미입니다.", "ja-JP": "こんにちは！私はニューロレンズのアシスタントです。", "zh-CN": "你好！我是你的神经镜助手。", "fr-FR": "Bonjour ! Je suis votre assistant NeuroLens.", "es-ES": "¡Hola! Soy tu asistente NeuroLens." };

const revealed = new Set(); // message ids already animated, so tab switches don't replay them

function Reveal({ id, text, onTick }) {
  const words = text.split(/(\s+)/);
  const [count, setCount] = useState(revealed.has(id) ? words.length : 0);
  useEffect(() => {
    if (revealed.has(id)) return undefined;
    const t = setInterval(() => setCount((c) => { if (c + 2 >= words.length) { clearInterval(t); revealed.add(id); return words.length; } return c + 2; }), 32);
    return () => clearInterval(t);
  }, [id, words.length]);
  useEffect(() => { onTick?.(); }, [count, onTick]);
  return <p>{words.slice(0, count).join("")}{count < words.length && <span className="caret" />}</p>;
}

const PROMPTS = ["Help me focus for 25 minutes", "Give me a memory exercise", "Suggest a calming break", "Explain a difficult topic simply", "मुझे एक छोटी कहानी सुनाओ"];

export default function Assistant({ messages, setMessages, userName }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(() => { try { return localStorage.getItem("nl-autospeak") === "1"; } catch { return false; } });
  const [voices, setVoices] = useState([]);
  const [voiceName, setVoiceName] = useState(() => { try { return localStorage.getItem("nl-voice") || ""; } catch { return ""; } });
  const [rate, setRate] = useState(() => { try { return Number(localStorage.getItem("nl-rate")) || 0.95; } catch { return 0.95; } });
  const [micLang, setMicLang] = useState("en-IN");
  const [note, setNote] = useState("");
  const recRef = useRef(null);
  const endRef = useRef(null);
  const scroll = () => endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });

  useEffect(() => {
    if (!("speechSynthesis" in window)) return undefined;
    const load = () => setVoices(sortVoices(window.speechSynthesis.getVoices()));
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, []);
  useEffect(() => () => { recRef.current?.stop(); window.speechSynthesis?.cancel(); }, []);
  useEffect(() => { scroll(); }, [messages, loading]);
  useEffect(() => { try { localStorage.setItem("nl-autospeak", autoSpeak ? "1" : "0"); localStorage.setItem("nl-voice", voiceName); localStorage.setItem("nl-rate", String(rate)); } catch { /* storage unavailable */ } }, [autoSpeak, voiceName, rate]);

  const chosenVoice = voices.find((v) => v.name === voiceName) || pickVoice(voices, "en-IN");
  const speak = (t, forced) => {
    const d = detectLang(t);
    const lang = forced || (d !== "en-IN" ? d : /^(fr|es)/.test(micLang) ? micLang : "en-IN");
    if (!speakText(t, { voices, voice: chosenVoice, lang, rate, onStart: () => setSpeaking(true), onEnd: () => setSpeaking(false) })) setNote("Speech output is not supported in this browser.");
  };
  const stopSpeaking = () => { window.speechSynthesis?.cancel(); setSpeaking(false); };

  const send = async (override) => {
    const msg = (override ?? text).trim();
    if (!msg || loading) return;
    setMessages((p) => [...p, { id: `u${Date.now()}`, role: "user", text: msg }]);
    setText(""); setLoading(true);
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || "http://127.0.0.1:5000"}/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: msg }) });
      const raw = await response.text();
      let parsed;
      try { parsed = JSON.parse(raw); } catch { throw new Error("Backend returned an invalid response."); }
      if (!response.ok) throw new Error(typeof parsed.error === "string" ? parsed.error : parsed.error?.message || "Request failed");
      const reply = parsed.reply || "No response received.";
      setMessages((p) => [...p, { id: `a${Date.now()}`, role: "assistant", text: reply }]);
      if (autoSpeak) speak(reply);
    } catch (error) {
      setMessages((p) => [...p, { id: `a${Date.now()}`, role: "assistant", text: `I couldn't reach the assistant: ${error.message}` }]);
    } finally { setLoading(false); }
  };

  const toggleMic = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setNote("Voice input needs Chrome or Edge. You can still type."); return; }
    if (listening) { recRef.current?.stop(); setListening(false); return; }
    const rec = new SR();
    rec.lang = micLang; rec.interimResults = false; rec.continuous = false;
    rec.onresult = (e) => { setText(e.results[0][0].transcript); setListening(false); };
    rec.onerror = () => setListening(false); rec.onend = () => setListening(false);
    recRef.current = rec; stopSpeaking(); setListening(true); rec.start();
  };

  const mode = listening ? "listening" : loading ? "thinking" : speaking ? "speaking" : "idle";
  const status = { listening: "Listening… go ahead and speak", thinking: "Thinking it through…", speaking: "Speaking…", idle: `Namaste${userName ? `, ${userName}` : ""}. How can I help?` }[mode];
  const indian = hasIndianVoice(voices);

  return (
    <section className="panel assistant-panel">
      <div className="panel-heading"><div className="large-icon purple">✦</div><div><h2>NeuroLens AI</h2><p>Ask in any language. Voice works in English, Hindi, Telugu, Tamil, Malayalam, Kannada, Bengali, Korean, Japanese, Chinese, French and Spanish.</p></div><span className={`status-pill ${mode !== "idle" ? "live" : ""}`}><i /> {mode === "idle" ? "Assistant ready" : mode}</span></div>

      <div className={`assistant-stage mode-${mode}`}>
        <NeuralOrb mode={mode} size={230} />
        <div className="stage-copy">
          <strong key={mode}>{status}</strong>
          <p>Type below, or tap the microphone and talk.</p>
          <div className="prompt-chips">{PROMPTS.map((x) => <button key={x} onClick={() => send(x)}>{x}</button>)}</div>
        </div>
      </div>

      <div className="voice-bar">
        <label>🎙 Speak &amp; listen in
          <select value={micLang} onChange={(e) => setMicLang(e.target.value)}>{languages.map((l) => <option key={l[0]} value={l[1]}>{l[3]} · {l[0]}</option>)}</select>
        </label>
        <label>🔊 Voice
          <select value={chosenVoice?.name || ""} onChange={(e) => setVoiceName(e.target.value)} disabled={!voices.length}>
            {voices.length === 0 && <option>No voices found</option>}
            {voices.slice(0, 40).map((v) => <option key={v.name} value={v.name}>{v.name.replace(/^Microsoft |^Google /, "")} · {v.lang}</option>)}
          </select>
        </label>
        <label className="rate">Speed {rate.toFixed(2)}×<input type="range" min="0.7" max="1.2" step="0.05" value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
        <label className="check"><input type="checkbox" checked={autoSpeak} onChange={(e) => { setAutoSpeak(e.target.checked); if (!e.target.checked) stopSpeaking(); }} /> Read replies aloud</label>
        <button className="secondary-btn" onClick={() => speak(SAMPLE[micLang] || SAMPLE["en-IN"], micLang)}>▶ Test voice</button>
        {speaking && <button className="secondary-btn" onClick={stopSpeaking}>■ Stop</button>}
      </div>
      {voices.length > 0 && !indian && <p className="micro-note warn">No Indian English voice was found on this device. In Microsoft Edge on Windows, “Microsoft Neerja Online (Natural) – English (India)” is usually available. You can also add one under Settings → Time &amp; language → Speech.</p>}

      <div className="chat-window">
        {messages.length === 0 && <div className="chat-welcome"><div className="welcome-symbol">✧</div><h2>What would you like to explore?</h2><p>Your conversation will appear here.</p></div>}
        {messages.map((m) => (
          <div key={m.id} className={`chat-message ${m.role}`}>
            <div className="msg-avatar">{m.role === "user" ? (userName || "Y").charAt(0).toUpperCase() : "✦"}</div>
            <div className="msg-body">
              <span>{m.role === "user" ? "You" : "NeuroLens AI"}</span>
              {m.role === "assistant" ? <Reveal id={m.id} text={m.text} onTick={scroll} /> : <p>{m.text}</p>}
              {m.role === "assistant" && <button className="speak-reply" onClick={() => speak(m.text)}>▶ Listen</button>}
            </div>
          </div>
        ))}
        {loading && <div className="chat-message assistant"><div className="msg-avatar">✦</div><div className="msg-body"><span>NeuroLens AI</span><p className="typing-dots"><i /><i /><i /></p></div></div>}
        <div ref={endRef} />
      </div>

      <div className="chat-input-area">
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Message your AI companion…" disabled={loading} lang={normLang(micLang)} />
        <button className={`voice-btn ${listening ? "is-live" : ""}`} onClick={toggleMic} title="Voice input" aria-label="Voice input">{listening ? "■" : "🎙"}</button>
        <button className="primary-btn" onClick={() => send()} disabled={loading || !text.trim()}>Send ↑</button>
      </div>
      <p className="micro-note">{note || "Voice features depend on browser support and microphone permission."}</p>
    </section>
  );
}
