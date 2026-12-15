import type { Config } from "@netlify/functions";
import { GoogleGenAI } from "@google/genai";
import { allow, currentUser, json, tooMany } from "../lib/auth.js";

// AI Gateway supplies the Gemini credentials at runtime.
const ai = new GoogleGenAI({});

// AI Assistant endpoint. Request/response contract is unchanged: { message } -> { reply, status }.
export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);
  try {
    const user = await currentUser(req);
    if (!user) return json({ error: "Please log in to continue." }, 401);
    let body: { message?: unknown } = {};
    try { body = await req.json(); } catch { /* handled below */ }
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message) return json({ error: "Please enter a valid message." }, 400);
    if (message.length > 4000) return json({ error: "Please keep your message under 4000 characters." }, 400);
    if (!(await allow(`ai:${user.id}`, 30, 60 * 1000))) return tooMany("messages");
    const response = await ai.models.generateContent({ model: "gemini-3.5-flash-lite", contents: message });
    return json({ reply: response.text, status: "success" });
  } catch (error) {
    console.error("Gemini API Error:", error);
    return json({ error: "AI response failed. Please try again." }, 500);
  }
};

export const config: Config = { path: ["/ask", "/api/ask"] };
