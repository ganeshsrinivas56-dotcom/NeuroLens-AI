# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.

## NeuroLens login and registration

This project uses the existing Express server in `src/server/index.js` (not a Flask backend). The existing AI Assistant `POST /ask` route and its `{ "message": "..." }` request contract are preserved.

### Start the application

1. Open the project folder in VS Code.
2. Open a terminal and run `npm install`.
3. Create a local `.env` file by copying `.env.example` to `.env`, then add your own `GEMINI_API_KEY`. Never upload or commit the real `.env` file.
4. Open a second terminal and run `npm run server` to start the Express API on port 5000.
5. In the first terminal run `npm run dev` to start the React/Vite app. Open the local URL Vite prints (normally `http://localhost:5173`).

### Authentication features

- Email/password registration and login.
- Passwords are stored as salted scrypt hashes; plaintext passwords are never written to the user file.
- Login uses an opaque random session token in an HttpOnly, SameSite=Lax cookie. The server stores only a SHA-256 hash of each token.
- Seven-day sessions and logout/revocation.
- User-specific game progress is stored in this browser under a key unique to the account ID.
- Local account/session records are created in `data/` on first use. Keep this folder private and back it up securely if you need to retain local accounts.

This is a starter authentication implementation for local development and a small project. Before public production deployment, add HTTPS, login rate limiting, account recovery/email verification, stronger operational database backups, and deployment-specific security review.

## NeuroLens v3 additions

- **10 levels per game** (12 games). Clear a level with at least one star to unlock the next. Stars, results and unlocks are saved per account in `progress.levels`.
- **Level generators** live in `src/games/levels.js`; gameplay in `src/games/GameArena.jsx`.
- **Progress charts** (`src/components/Charts.jsx`): score trend, skill radar, level skyline, stars donut, training heatmap, 24-hour clock, calm bubbles. Use "Preview with sample data" on My Progress to see them filled in.
- **Brain Relax sound mixer** (`src/audio/relaxAudio.js`, `src/components/RelaxPanel.jsx`): eight generated ambient layers, presets, master volume and a sleep timer. No audio files needed.
- **UI/animation layer**: `src/ui-v3.css`.

## Publishing on Netlify

The production backend runs on Netlify, so no separate server or `.env` file is needed once deployed:

- **API:** Netlify Functions in `netlify/functions/` serve the same routes the app already uses: `/api/auth/*` (register, login, me, logout, Google), `/ask` (AI Assistant, `{ "message": "..." }` → `{ "reply": "..." }`) and `/api/translate`.
- **Accounts and sessions:** Netlify Database (managed Postgres). The schema is in `db/schema.ts`; migrations in `netlify/database/migrations/` are applied automatically on deploy. After changing the schema, run `npx drizzle-kit generate --name <change_name>`.
- **AI:** Gemini requests go through Netlify AI Gateway, so no `GEMINI_API_KEY` is needed in production.
- **Abuse protection:** login, sign-up and AI requests are rate limited, and the AI Assistant and Translator require a signed-in account.
- **Google sign-in (optional):** set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` as Netlify environment variables and register `https://<your-site>/api/auth/google/callback` as an authorized redirect URI in Google Cloud. Until then, the button shows "Google sign-in is not configured".

To run the Netlify version locally, use `netlify dev` instead of `npm run server` + `npm run dev`. The Express server in `src/server/index.js` is kept for the original local workflow only and is not deployed.
