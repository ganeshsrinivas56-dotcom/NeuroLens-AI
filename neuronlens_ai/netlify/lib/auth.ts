import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { rateLimits, sessions, users } from "../../db/schema.js";

export const COOKIE_NAME = "neurolens_session";
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;

export type PublicUser = { id: string; name: string; email: string };

export const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });

const isSecure = (req: Request) => new URL(req.url).protocol === "https:";

export function getCookie(req: Request, name: string) {
  const raw = req.headers.get("cookie") || "";
  const part = raw.split(";").map((x) => x.trim()).find((x) => x.startsWith(`${name}=`));
  if (!part) return "";
  try { return decodeURIComponent(part.slice(name.length + 1)); } catch { return ""; }
}

export function sessionCookie(req: Request, token: string) {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MS / 1000}${isSecure(req) ? "; Secure" : ""}`;
}
export function clearedCookie(req: Request) {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isSecure(req) ? "; Secure" : ""}`;
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  // Housekeeping: drop expired sessions whenever a new one is issued.
  await db.delete(sessions).where(lt(sessions.expiresAt, new Date()));
  await db.insert(sessions).values({ tokenHash: tokenHash(token), userId, expiresAt: new Date(Date.now() + SESSION_MS) });
  return token;
}

export async function currentUser(req: Request): Promise<PublicUser | null> {
  const token = getCookie(req, COOKIE_NAME);
  if (!token) return null;
  const [row] = await db
    .select({ id: users.id, name: users.name, email: users.email })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return row ?? null;
}

/** Fixed-window rate limiter backed by the database. Returns true when the request is allowed. */
export async function allow(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const cutoff = now - windowMs;
  const [row] = await db
    .insert(rateLimits)
    .values({ key, count: 1, windowStart: now })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`CASE WHEN ${rateLimits.windowStart} < ${cutoff} THEN 1 ELSE ${rateLimits.count} + 1 END`,
        windowStart: sql`CASE WHEN ${rateLimits.windowStart} < ${cutoff} THEN ${now} ELSE ${rateLimits.windowStart} END`,
      },
    })
    .returning({ count: rateLimits.count });
  return (row?.count ?? 1) <= limit;
}

export const tooMany = (what = "attempts") =>
  json({ error: `Too many ${what}. Please wait a few minutes and try again.` }, 429);
