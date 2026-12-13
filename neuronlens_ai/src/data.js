export const sections = [
  { id: "home", icon: "⌂", name: "Dashboard" },
  { id: "assistant", icon: "✦", name: "AI Assistant" },
  { id: "relax", icon: "☁", name: "Brain Relax" },
  { id: "games", icon: "◈", name: "Brain Games" },
  { id: "progress", icon: "▥", name: "My Progress" },
];

// [id, name, description, icon, skill]
export const gameList = [
  ["number", "Number Memory", "Remember a number sequence", "🔢", "Memory"],
  ["sequence", "Sequence Memory", "Repeat the flashing tile pattern", "🎨", "Memory"],
  ["math", "Math Sprint", "Solve quick calculations", "➗", "Focus"],
  ["pattern", "Pattern Finder", "Find what comes next", "🔷", "Logic"],
  ["words", "Word Memory", "Remember the words shown", "📝", "Memory"],
  ["reaction", "Reaction Test", "Tap when the target turns green", "⚡", "Reaction"],
  ["spatial", "Spatial Match", "Pick the correctly rotated shape", "🧊", "Problem Solving"],
  ["sudoku", "Mini Sudoku", "Fill the grid, no repeats", "🧮", "Logic"],
  ["stroop", "Color Stroop", "Choose the ink color, not the word", "🌈", "Focus"],
  ["odd", "Odd One Out", "Spot the different symbol", "🧩", "Focus"],
  ["pairs", "Matching Pairs", "Find matching card pairs", "🃏", "Memory"],
  ["logic", "Logic Master", "Solve short reasoning puzzles", "🧠", "Logic"],
];

export const skills = ["Memory", "Focus", "Reaction", "Logic", "Problem Solving"];

export const relaxList = [
  ["breath", "Guided Breathing", "A paced 4–4–4–2 breathing cycle.", "🌬️"],
  ["meditate", "Meditation Mode", "A short mindful pause with a gentle focus prompt.", "🧘"],
  ["rain", "Rain Ambience", "A quiet visualization of steady rainfall.", "🌧️"],
  ["ocean", "Ocean Pause", "Imagine a slow wave arriving and receding.", "🌊"],
  ["forest", "Forest Mindfulness", "Notice imagined birds, leaves and fresh air.", "🌲"],
  ["sleep", "Sleep Wind-down", "A low-stimulation routine before rest.", "🌙"],
  ["ground", "Stress Relief", "Use the 5–4–3–2–1 grounding exercise.", "🪷"],
  ["visual", "Relaxing Visuals", "Follow a slow visual focus and release tension.", "✨"],
];

export const relaxCopy = {
  breath: "Follow the gentle rhythm: breathe in for four seconds, hold for four, breathe out for four, then rest for two.",
  meditate: "Let your shoulders soften. Notice your breath without trying to change it. When your mind wanders, gently return your attention.",
  rain: "Imagine rain tapping softly against a window. Let each sound become a reminder to unclench your jaw and relax your shoulders.",
  ocean: "Imagine a wave slowly arriving, then drawing back. Breathe naturally and let your attention move with the rhythm.",
  forest: "Picture a quiet forest. Notice the light, the leaves and the space between sounds. Take one unhurried breath.",
  sleep: "Dim your surroundings, put your device aside when ready, and relax each part of your body from forehead to toes.",
  ground: "Name 5 things you see, 4 things you feel, 3 things you hear, 2 things you smell and 1 thing you taste.",
  visual: "Rest your eyes on the slow pulse. Let your gaze soften and release tension from your forehead and hands.",
};

// Ambient sound layers for the Brain Relax mixer.
export const soundLayers = [
  { id: "rain", name: "Rain", icon: "🌧️" },
  { id: "ocean", name: "Ocean", icon: "🌊" },
  { id: "wind", name: "Wind", icon: "🍃" },
  { id: "fire", name: "Fireplace", icon: "🔥" },
  { id: "birds", name: "Birdsong", icon: "🐦" },
  { id: "night", name: "Night crickets", icon: "🦗" },
  { id: "stream", name: "Stream", icon: "💧" },
  { id: "brown", name: "Deep hum", icon: "🌌" },
];

export const MAX_LEVEL = 10;
export const tierOf = (level) => (level <= 3 ? "Easy" : level <= 7 ? "Medium" : "Hard");
export const levelNames = ["Warm-up", "Easy going", "Getting sharp", "In focus", "Challenger", "Advanced", "Expert", "Master", "Grandmaster", "Legend"];

export const tierOfItem = (item) => (typeof item.level === "number" ? tierOf(item.level) : item.level || "Easy");

// The 12 languages with voice input and voice output: [name, BCP-47 speech code, fallback-translator code, native name]
export const languages = [
  ["English", "en-IN", "en", "English"], ["Hindi", "hi-IN", "hi", "हिन्दी"], ["Telugu", "te-IN", "te", "తెలుగు"], ["Tamil", "ta-IN", "ta", "தமிழ்"],
  ["Malayalam", "ml-IN", "ml", "മലയാളം"], ["Kannada", "kn-IN", "kn", "ಕನ್ನಡ"], ["Bengali", "bn-IN", "bn", "বাংলা"], ["Korean", "ko-KR", "ko", "한국어"],
  ["Japanese", "ja-JP", "ja", "日本語"], ["Chinese", "zh-CN", "zh-CN", "中文"], ["French", "fr-FR", "fr", "Français"], ["Spanish", "es-ES", "es", "Español"],
];
// Other target languages (any language name also works when the backend is running).
export const moreLanguages = [
  ["Marathi", "mr-IN", "mr"], ["Gujarati", "gu-IN", "gu"], ["Punjabi", "pa-IN", "pa"], ["Urdu", "ur-IN", "ur"], ["Odia", "or-IN", "or"], ["Assamese", "as-IN", "as"],
  ["Nepali", "ne-NP", "ne"], ["Sinhala", "si-LK", "si"], ["German", "de-DE", "de"], ["Italian", "it-IT", "it"], ["Portuguese", "pt-PT", "pt"], ["Russian", "ru-RU", "ru"],
  ["Arabic", "ar-SA", "ar"], ["Turkish", "tr-TR", "tr"], ["Thai", "th-TH", "th"], ["Vietnamese", "vi-VN", "vi"], ["Indonesian", "id-ID", "id"], ["Dutch", "nl-NL", "nl"],
  ["Greek", "el-GR", "el"], ["Polish", "pl-PL", "pl"], ["Swahili", "sw-KE", "sw"], ["Persian", "fa-IR", "fa"], ["Hebrew", "he-IL", "he"],
];
export const findLanguage = (name = "") => [...languages, ...moreLanguages].find((l) => l[0].toLowerCase() === name.trim().toLowerCase());
