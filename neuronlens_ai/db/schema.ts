import { pgTable, text, timestamp, integer, bigint, index } from "drizzle-orm/pg-core";

// Accounts. Passwords are stored only as salted scrypt hashes; Google-only accounts have no password.
export const users = pgTable("users", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  salt: text(),
  passwordHash: text("password_hash"),
  googleId: text("google_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// Login sessions. Only a SHA-256 hash of the cookie token is stored.
export const sessions = pgTable(
  "sessions",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_id_idx").on(t.userId), index("sessions_expires_at_idx").on(t.expiresAt)],
);

// One-time Google OAuth state values (CSRF protection for the callback).
export const oauthStates = pgTable("oauth_states", {
  state: text().primaryKey(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

// Fixed-window counters for login, registration and AI request rate limiting.
export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  count: integer().notNull(),
  windowStart: bigint("window_start", { mode: "number" }).notNull(),
});
