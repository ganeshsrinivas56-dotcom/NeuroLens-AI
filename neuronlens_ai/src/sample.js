import { gameList, tierOf } from "./data.js";

// Demo data so the Progress charts can be previewed before you have played much.
export function makeSampleProgress() {
  const rnd = (n) => Math.floor(Math.random() * n);
  const history = [], levels = {}, relaxLog = [];
  const now = Date.now();
  for (let i = 0; i < 70; i++) {
    const daysAgo = Math.floor(Math.pow(Math.random(), 1.6) * 110);
    const d = new Date(now - daysAgo * 86400000);
    d.setHours([7, 8, 13, 19, 20, 21, 22][rnd(7)], rnd(60));
    const g = gameList[rnd(gameList.length)];
    const level = 1 + Math.min(9, Math.floor(Math.random() * (3 + (110 - daysAgo) / 14)));
    const stars = Math.random() < 0.18 ? 0 : 1 + rnd(3);
    const points = stars ? Math.round((10 + level * 4) * (0.5 + stars * 0.25)) : 0;
    history.push({ game: g[0], name: g[1], level, tier: tierOf(level), correct: stars > 0, stars, points, date: d.toISOString() });
    if (stars) { levels[g[0]] = levels[g[0]] || {}; for (let l = 1; l <= level; l++) levels[g[0]][l] = Math.max(levels[g[0]][l] || 0, l === level ? stars : 1 + rnd(3)); }
  }
  history.sort((a, b) => new Date(a.date) - new Date(b.date));
  let relaxMinutes = 0;
  for (let i = 0; i < 14; i++) if (Math.random() < 0.7) { const minutes = 2 + rnd(20), d = new Date(now - i * 86400000); relaxMinutes += minutes; relaxLog.push({ date: d.toISOString(), minutes, scene: "ocean" }); }
  return { history, relaxMinutes, levels, relaxLog };
}
