// Speech helpers tuned for an Indian-English voice.
const FEMALE_HINT = /neerja|heera|veena|lekha|swara|kalpana|zira|aria|jenny|female/i;

export const normLang = (l = "") => l.replace("_", "-").toLowerCase();

export function sortVoices(voices) {
  const score = (v) => {
    const l = normLang(v.lang);
    let s = 0;
    if (l === "en-in") s += 100; else if (l === "hi-in") s += 80; else if (l.endsWith("-in")) s += 60; else if (l.startsWith("en")) s += 20;
    if (/natural|online/i.test(v.name)) s += 15;
    if (FEMALE_HINT.test(v.name)) s += 5;
    return s;
  };
  return [...voices].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}

export function pickVoice(voices, lang = "en-IN") {
  const want = normLang(lang);
  const sorted = sortVoices(voices);
  return sorted.find((v) => normLang(v.lang) === want) || sorted.find((v) => normLang(v.lang).startsWith(want.slice(0, 2))) || sorted[0] || null;
}

export const hasIndianVoice = (voices) => voices.some((v) => normLang(v.lang).endsWith("-in"));

const SCRIPTS = [[/[ऀ-ॿ]/, "hi-IN"], [/[஀-௿]/, "ta-IN"], [/[ఀ-౿]/, "te-IN"], [/[ಀ-೿]/, "kn-IN"], [/[ഀ-ൿ]/, "ml-IN"], [/[ঀ-৿]/, "bn-IN"], [/[઀-૿]/, "gu-IN"], [/[਀-੿]/, "pa-IN"], [/[؀-ۿ]/, "ur-IN"]];
export const detectLang = (text) => (SCRIPTS.find(([re]) => re.test(text)) || [0, "en-IN"])[1];

export function speakText(text, { voices, voice, lang, rate = 0.95, onStart, onEnd }) {
  if (!("speechSynthesis" in window)) return false;
  window.speechSynthesis.cancel();
  const clean = text.replace(/[*_`#>]/g, "").slice(0, 1800);
  const u = new SpeechSynthesisUtterance(clean);
  const target = lang || detectLang(clean);
  const chosen = voice && normLang(voice.lang).slice(0, 2) === normLang(target).slice(0, 2) ? voice : pickVoice(voices, target);
  if (chosen) u.voice = chosen;
  u.lang = chosen?.lang || target;
  u.rate = rate; u.pitch = 1; u.volume = 1;
  u.onstart = () => onStart?.(); u.onend = () => onEnd?.(); u.onerror = () => onEnd?.();
  window.speechSynthesis.speak(u);
  return true;
}

export const hasVoiceFor = (voices, lang) => voices.some((v) => normLang(v.lang).slice(0, 2) === normLang(lang).slice(0, 2));
