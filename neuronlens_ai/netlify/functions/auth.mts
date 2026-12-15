import type { Config, Context } from "@netlify/functions";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import { OAuth2Client } from "google-auth-library";
import { db } from "../../db/index.js";
import { oauthStates, sessions, users } from "../../db/schema.js";
import { COOKIE_NAME, allow, clearedCookie, createSession, currentUser, getCookie, json, sessionCookie, tokenHash, tooMany } from "../lib/auth.js";

const scrypt = promisify(scryptCallback) as (password: string, salt: string, keylen: number) => Promise<Buffer>;
const MIN15 = 15 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

async function readBody(req: Request) {
  try { return (await req.json()) as Record<string, unknown>; } catch { return {}; }
}

// Registration: email/password account with a salted, slow password hash.
async function register(req: Request, context: Context) {
  if (!(await allow(`register:ip:${context.ip}`, 10, HOUR))) return tooMany("sign-up attempts");
  const body = await readBody(req);
  const name = String(body.name || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const password = String(body.password || "");
  if (name.length < 2 || name.length > 70) return json({ error: "Enter your name (2–70 characters)." }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: "Enter a valid email address." }, 400);
  if (password.length < 8 || password.length > 128) return json({ error: "Password must be 8–128 characters long." }, 400);
  const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing) return json({ error: "An account with this email already exists. Please log in." }, 409);
  const salt = randomBytes(16).toString("hex");
  const passwordHash = (await scrypt(password, salt, 64)).toString("hex");
  const id = randomBytes(16).toString("hex");
  const inserted = await db.insert(users).values({ id, name, email, salt, passwordHash }).onConflictDoNothing().returning({ id: users.id });
  if (!inserted.length) return json({ error: "An account with this email already exists. Please log in." }, 409);
  const token = await createSession(id);
  return json({ user: { id, name, email } }, 201, { "Set-Cookie": sessionCookie(req, token) });
}

async function login(req: Request, context: Context) {
  const body = await readBody(req);
  const email = String(body.email || "").trim().toLowerCase().slice(0, 254);
  const password = String(body.password || "").slice(0, 128);
  const ipOk = await allow(`login:ip:${context.ip}`, 30, MIN15);
  const emailOk = await allow(`login:email:${email}`, 10, MIN15);
  if (!ipOk || !emailOk) return tooMany("login attempts");
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user || !user.salt || !user.passwordHash) return json({ error: "Email or password is incorrect." }, 401);
  const attempted = await scrypt(password, user.salt, 64);
  const expected = Buffer.from(user.passwordHash, "hex");
  if (attempted.length !== expected.length || !timingSafeEqual(attempted, expected)) return json({ error: "Email or password is incorrect." }, 401);
  const token = await createSession(user.id);
  return json({ user: { id: user.id, name: user.name, email: user.email } }, 200, { "Set-Cookie": sessionCookie(req, token) });
}

async function me(req: Request) {
  const user = await currentUser(req);
  if (!user) return json({ error: "Please log in to continue." }, 401);
  return json({ user });
}

async function logout(req: Request) {
  const token = getCookie(req, COOKIE_NAME);
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash(token)));
  return json({ status: "success" }, 200, { "Set-Cookie": clearedCookie(req) });
}

/* ---------- Google OAuth (active only when GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set) ---------- */
function googleClient(req: Request) {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) return null;
  const redirect = process.env.GOOGLE_REDIRECT_URI || `${new URL(req.url).origin}/api/auth/google/callback`;
  return { client: new OAuth2Client(id, secret, redirect), clientId: id };
}
const frontend = (req: Request) => (process.env.FRONTEND_URL || new URL(req.url).origin).replace(/\/$/, "");
const redirect = (to: string, headers: Record<string, string> = {}) =>
  new Response(null, { status: 302, headers: { Location: to, "Cache-Control": "no-store", ...headers } });

async function googleStart(req: Request) {
  const google = googleClient(req);
  if (!google) return redirect(`${frontend(req)}/?authError=google_not_configured`);
  const state = randomBytes(24).toString("hex");
  await db.insert(oauthStates).values({ state, expiresAt: new Date(Date.now() + 10 * 60 * 1000) });
  return redirect(google.client.generateAuthUrl({ access_type: "online", scope: ["openid", "email", "profile"], state, prompt: "select_account" }));
}

async function googleCallback(req: Request) {
  const base = frontend(req);
  try {
    const google = googleClient(req);
    if (!google) return redirect(`${base}/?authError=google_not_configured`);
    const params = new URL(req.url).searchParams;
    const state = params.get("state") || "";
    const [pending] = state ? await db.delete(oauthStates).where(eq(oauthStates.state, state)).returning() : [];
    if (!pending || pending.expiresAt.getTime() < Date.now()) return redirect(`${base}/?authError=google_state_invalid`);
    if (params.get("error")) return redirect(`${base}/?authError=google_cancelled`);
    const code = params.get("code") || "";
    if (!code) return redirect(`${base}/?authError=google_code_missing`);

    const { tokens } = await google.client.getToken(code);
    if (!tokens.id_token) throw new Error("Google did not return an ID token.");
    const ticket = await google.client.verifyIdToken({ idToken: tokens.id_token, audience: google.clientId });
    const profile = ticket.getPayload();
    if (!profile?.sub || !profile.email || profile.email_verified !== true) return redirect(`${base}/?authError=google_email_unverified`);

    const email = profile.email.toLowerCase();
    let [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (user) {
      // Google has verified ownership of this email; link it to the existing account.
      await db.update(users).set({ googleId: profile.sub }).where(eq(users.id, user.id));
    } else {
      const name = String(profile.name || email.split("@")[0]).trim().slice(0, 70) || "NeuroLens user";
      [user] = await db.insert(users).values({ id: randomBytes(16).toString("hex"), name, email, googleId: profile.sub }).returning();
    }
    const token = await createSession(user.id);
    return redirect(base, { "Set-Cookie": sessionCookie(req, token) });
  } catch (error) {
    console.error("Google sign-in failed:", error);
    return redirect(`${base}/?authError=google_signin_failed`);
  }
}

export default async (req: Request, context: Context) => {
  const route = new URL(req.url).pathname.replace(/\/+$/, "").replace(/^\/api\/auth\//, "");
  const method = req.method;
  try {
    if (route === "register" && method === "POST") return await register(req, context);
    if (route === "login" && method === "POST") return await login(req, context);
    if (route === "me" && method === "GET") return await me(req);
    if (route === "logout" && method === "POST") return await logout(req);
    if (route === "google" && method === "GET") return await googleStart(req);
    if (route === "google/callback" && method === "GET") return await googleCallback(req);
    return json({ error: "Not found." }, 404);
  } catch (error) {
    console.error(`Auth ${route} failed:`, error);
    const messages: Record<string, string> = {
      register: "Could not create your account. Please try again.",
      login: "Could not log in. Please try again.",
      me: "Could not verify your session.",
      logout: "Could not log out.",
    };
    return json({ error: messages[route] || "Something went wrong. Please try again." }, 500);
  }
};

export const config: Config = {
  path: ["/api/auth/register", "/api/auth/login", "/api/auth/me", "/api/auth/logout", "/api/auth/google", "/api/auth/google/callback"],
};
