import type { Config } from "@netlify/functions";
import { GoogleGenAI } from "@google/genai";
import { allow, currentUser, json, tooMany } from "../lib/auth.js";

const ai = new GoogleGenAI({});

// Translator used by the dashboard: detects the input language and translates into any language.
export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const user = await currentUser(req);
    if (!user) return json({ error: "Please log in to continue." }, 401);
    let body: { text?: unknown; target?: unknown } = {};
    try { body = await req.json(); } catch { /* handled below */ }
    const text = String(body.text || "").trim();
    const target = String(body.target || "").replace(/[^\p{L}\p{N} ()-]/gu, "").trim().slice(0, 40);
    if (!text || text.length > 2000) return json({ error: "Enter 1–2000 characters to translate." }, 400);
    if (!target) return json({ error: "Choose a language to translate into." }, 400);
    if (!(await allow(`ai:${user.id}`, 30, 60 * 1000))) return tooMany("requests");
    const prompt = `Detect the language of the text between the markers, then translate it into ${target}. Keep the meaning, tone and names. Reply as JSON only: {"detected":"<language name in English>","translation":"<translated text>"}\n<<<\n${text}\n>>>`;
    const response = await ai.models.generateContent({ model: "gemini-3.5-flash-lite", contents: prompt, config: { responseMimeType: "application/json" } });
    let out: { translation?: unknown; detected?: unknown };
    try { out = JSON.parse(response.text || ""); } catch { out = { translation: String(response.text || "").trim() }; }
    return json({ translation: String(out.translation || "").trim(), detected: String(out.detected || "").trim(), status: "success" });
  } catch (error) {
    console.error("Translate error:", error);
    return json({ error: "Translation failed. Please try again." }, 500);
  }
};

export const config: Config = { path: "/api/translate" };
