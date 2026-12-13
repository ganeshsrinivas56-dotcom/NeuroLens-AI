import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { OAuth2Client } from "google-auth-library";
import path from "path";
import { fileURLToPath } from "url";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from "crypto";
import { promisify } from "util";
import { mkdir, readFile, writeFile } from "fs/promises";

const scrypt = promisify(scryptCallback);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, "../../");
dotenv.config({ path: path.join(projectRoot, ".env") });

const app = express();
const PORT = Number(process.env.PORT || 5000);
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const GOOGLE_REDIRECT_URI = process.env.GOOGLE_REDIRECT_URI || "http://localhost:5000/api/auth/google/callback";
const googleOAuth = GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
  ? new OAuth2Client(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI)
  : null;
const pendingGoogleStates = new Map();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "1mb" }));

// Small-project persistent store. Passwords are stored only as scrypt hashes.
const dataDir = path.join(projectRoot, "data");
const usersFile = path.join(dataDir, "users.json");
const sessionsFile = path.join(dataDir, "sessions.json");
await mkdir(dataDir, { recursive: true });
async function readStore(file) {
  try { return JSON.parse(await readFile(file, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return []; throw error; }
}
async function writeStore(file, value) {
  const temp = `${file}.tmp`;
  await writeFile(temp, JSON.stringify(value, null, 2), { mode: 0o600 });
  const { rename } = await import("fs/promises");
  await rename(temp, file);
}
const tokenHash = token => createHash("sha256").update(token).digest("hex");
const cookieName = "neurolens_session";
const cookieOptions = `Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 7}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
function getCookie(req, name) {
  const raw = req.headers.cookie || "";
  const part = raw.split(";").map(x => x.trim()).find(x => x.startsWith(`${name}=`));
  return part ? decodeURIComponent(part.slice(name.length + 1)) : "";
}
async function currentUser(req) {
  const token = getCookie(req, cookieName);
  if (!token) return null;
  const sessions = await readStore(sessionsFile);
  const hash = tokenHash(token);
  const session = sessions.find(item => item.tokenHash === hash && item.expiresAt > Date.now());
  if (!session) return null;
  const users = await readStore(usersFile);
  const user = users.find(item => item.id === session.userId);
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}
async function requireAuth(req, res, next) {
  try {
    req.user = await currentUser(req);
    if (!req.user) return res.status(401).json({ error: "Please log in to continue." });
    next();
  } catch (error) { console.error("Session lookup failed:", error); res.status(500).json({ error: "Could not verify your session." }); }
}

// Registration: email/password account with a salted, slow password hash.
app.post("/api/auth/register", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    if (name.length < 2 || name.length > 70) return res.status(400).json({ error: "Enter your name (2–70 characters)." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return res.status(400).json({ error: "Enter a valid email address." });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ error: "Password must be 8–128 characters long." });
    const users = await readStore(usersFile);
    if (users.some(user => user.email === email)) return res.status(409).json({ error: "An account with this email already exists. Please log in." });
    const salt = randomBytes(16).toString("hex");
    const passwordHash = (await scrypt(password, salt, 64)).toString("hex");
    const user = { id: randomBytes(16).toString("hex"), name, email, salt, passwordHash, createdAt: new Date().toISOString() };
    users.push(user);
    await writeStore(usersFile, users);
    const token = randomBytes(32).toString("hex");
    const sessions = await readStore(sessionsFile);
    sessions.push({ tokenHash: tokenHash(token), userId: user.id, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
    await writeStore(sessionsFile, sessions);
    res.setHeader("Set-Cookie", `${cookieName}=${encodeURIComponent(token)}; ${cookieOptions}`);
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) { console.error("Registration failed:", error); res.status(500).json({ error: "Could not create your account. Please try again." }); }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const users = await readStore(usersFile);
    const user = users.find(item => item.email === email);
    if (!user) return res.status(401).json({ error: "Email or password is incorrect." });
    const attempted = await scrypt(password, user.salt, 64);
    const expected = Buffer.from(user.passwordHash, "hex");
    if (attempted.length !== expected.length || !timingSafeEqual(attempted, expected)) return res.status(401).json({ error: "Email or password is incorrect." });
    const token = randomBytes(32).toString("hex");
    const sessions = (await readStore(sessionsFile)).filter(item => item.expiresAt > Date.now());
    sessions.push({ tokenHash: tokenHash(token), userId: user.id, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
    await writeStore(sessionsFile, sessions);
    res.setHeader("Set-Cookie", `${cookieName}=${encodeURIComponent(token)}; ${cookieOptions}`);
    res.json({ user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) { console.error("Login failed:", error); res.status(500).json({ error: "Could not log in. Please try again." }); }
});

// Google OAuth: use a one-time state value to protect the callback against CSRF.
app.get("/api/auth/google", (req, res) => {
  if (!googleOAuth) return res.status(503).send("Google sign-in is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.");
  const state = randomBytes(24).toString("hex");
  pendingGoogleStates.set(state, Date.now() + 10 * 60 * 1000);
  const authorizationUrl = googleOAuth.generateAuthUrl({
    access_type: "online",
    scope: ["openid", "email", "profile"],
    state,
    prompt: "select_account",
  });
  res.redirect(authorizationUrl);
});

app.get("/api/auth/google/callback", async (req, res) => {
  try {
    if (!googleOAuth) return res.redirect(`${FRONTEND_URL}/?authError=google_not_configured`);
    const state = String(req.query.state || "");
    const expiresAt = pendingGoogleStates.get(state);
    pendingGoogleStates.delete(state);
    for (const [key, expiry] of pendingGoogleStates) if (expiry < Date.now()) pendingGoogleStates.delete(key);
    if (!state || !expiresAt || expiresAt < Date.now()) return res.redirect(`${FRONTEND_URL}/?authError=google_state_invalid`);
    if (req.query.error) return res.redirect(`${FRONTEND_URL}/?authError=google_cancelled`);
    const code = String(req.query.code || "");
    if (!code) return res.redirect(`${FRONTEND_URL}/?authError=google_code_missing`);

    const { tokens } = await googleOAuth.getToken(code);
    if (!tokens.id_token) throw new Error("Google did not return an ID token.");
    const ticket = await googleOAuth.verifyIdToken({ idToken: tokens.id_token, audience: GOOGLE_CLIENT_ID });
    const profile = ticket.getPayload();
    if (!profile?.sub || !profile.email || profile.email_verified !== true) {
      return res.redirect(`${FRONTEND_URL}/?authError=google_email_unverified`);
    }

    const email = profile.email.toLowerCase();
    const users = await readStore(usersFile);
    let user = users.find(item => item.email === email);
    if (user) {
      // Google has verified ownership of this email; link it to the existing local account.
      user.googleId = profile.sub;
      if (!user.name && profile.name) user.name = profile.name.slice(0, 70);
    } else {
      user = {
        id: randomBytes(16).toString("hex"),
        name: String(profile.name || email.split("@")[0]).trim().slice(0, 70) || "NeuroLens user",
        email,
        googleId: profile.sub,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
    }
    await writeStore(usersFile, users);

    const token = randomBytes(32).toString("hex");
    const sessions = (await readStore(sessionsFile)).filter(item => item.expiresAt > Date.now());
    sessions.push({ tokenHash: tokenHash(token), userId: user.id, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
    await writeStore(sessionsFile, sessions);
    res.setHeader("Set-Cookie", `${cookieName}=${encodeURIComponent(token)}; ${cookieOptions}`);
    return res.redirect(FRONTEND_URL);
  } catch (error) {
    console.error("Google sign-in failed:", error);
    return res.redirect(`${FRONTEND_URL}/?authError=google_signin_failed`);
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => res.json({ user: req.user }));
app.post("/api/auth/logout", async (req, res) => {
  try {
    const token = getCookie(req, cookieName);
    if (token) {
      const hash = tokenHash(token);
      const sessions = (await readStore(sessionsFile)).filter(item => item.tokenHash !== hash);
      await writeStore(sessionsFile, sessions);
    }
    res.setHeader("Set-Cookie", `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${process.env.NODE_ENV === "production" ? "; Secure" : ""}`);
    res.json({ status: "success" });
  } catch (error) { console.error("Logout failed:", error); res.status(500).json({ error: "Could not log out." }); }
});

// Existing AI assistant endpoint and request/response contract are preserved.
const apiKey = process.env.GEMINI_API_KEY;
let ai = null;
if (apiKey) ai = new GoogleGenAI({ apiKey });
else console.warn("GEMINI_API_KEY is missing from .env; AI Assistant requests will be unavailable.");
app.get("/", (req, res) => res.json({ message: "NeuroLens AI Backend is running!", status: "success" }));
app.post("/ask", async (req, res) => {
  try {
    const { message } = req.body;
    if (!message || typeof message !== "string" || !message.trim()) return res.status(400).json({ error: "Please enter a valid message." });
    if (!ai) return res.status(503).json({ error: "AI Assistant is not configured. Add GEMINI_API_KEY to your local .env file." });
    const response = await ai.models.generateContent({ model: "gemini-3.5-flash-lite", contents: message.trim() });
    res.json({ reply: response.text, status: "success" });
  } catch (error) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: error.message || "AI response failed." });
  }
});

// Translator used by the dashboard: detects the input language and translates into any language.
app.post("/api/translate", requireAuth, async (req, res) => {
  try {
    const text = String(req.body?.text || "").trim();
    const target = String(req.body?.target || "").replace(/[^\p{L}\p{N} ()-]/gu, "").trim().slice(0, 40);
    if (!text || text.length > 2000) return res.status(400).json({ error: "Enter 1–2000 characters to translate." });
    if (!target) return res.status(400).json({ error: "Choose a language to translate into." });
    if (!ai) return res.status(503).json({ error: "Translator is not configured. Add GEMINI_API_KEY to your local .env file." });
    const prompt = `Detect the language of the text between the markers, then translate it into ${target}. Keep the meaning, tone and names. Reply as JSON only: {"detected":"<language name in English>","translation":"<translated text>"}\n<<<\n${text}\n>>>`;
    const response = await ai.models.generateContent({ model: "gemini-3.5-flash-lite", contents: prompt, config: { responseMimeType: "application/json" } });
    let out;
    try { out = JSON.parse(response.text); } catch { out = { translation: String(response.text || "").trim() }; }
    res.json({ translation: String(out.translation || "").trim(), detected: String(out.detected || "").trim(), status: "success" });
  } catch (error) {
    console.error("Translate error:", error);
    res.status(500).json({ error: error.message || "Translation failed." });
  }
});

app.listen(PORT, () => console.log(`NeuroLens backend running at http://localhost:${PORT}`));
