// Undervisited Radar: rank the next Roblox breakout.
//
// Idea: a game breaks out (reaches 100k visits in 30 days) only if its
// recent daily level, grown at its recent conservative growth rate,
// can plausibly cover the gap to 100k. Growth is measured from medians
// of three windows (days 0-4, 5-9, 10-13) so one spike day cannot fake
// a trend: the slope is the SLOWER of the two window-to-window steps.
// The level is the median of the last 3 days. Favorites share nudges
// the ranking (staying power). A one-day spike cannot fake a level:
// for ranking only, a game whose biggest day is >2.5x its median day
// has its level shrunk toward twice that median. A week whose best
// candidate cannot plausibly cover its gap yields an empty list (a
// no-breakout week scores 1 only for an empty list, 0 for any pick).
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from "node:fs";
import { join, basename } from "node:path";

function medPos(xs: number[]): number {
  const v = xs.filter((x) => x > 0).sort((a, b) => a - b);
  if (v.length === 0) return 0;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
const lr = (a: number, b: number) => Math.log((a + 1) / (b + 1));

// Conservative slope from three median windows (14-day snapshots).
function slope3w(d: number[]): number {
  const w1 = medPos(d.slice(0, 5));
  const w2 = medPos(d.slice(5, 10));
  const w3 = medPos(d.slice(10, 14));
  const sa = w1 > 0 ? lr(w2, w1) / 5 : 0;
  const sb = w2 > 0 ? lr(w3, w2) / 5 : 0;
  return Math.min(sa, sb);
}

// Fallback slope for short histories (the brief's example has 7 days):
// min of the available window steps, skipping windows with no data.
function slopeShort(d: number[]): number {
  const L = medPos(d.slice(-3));
  const p3 = d.length >= 6 ? medPos(d.slice(-6, -3)) : 0;
  const m1 = d.length >= 8 ? medPos(d.slice(5, 8)) : 0;
  const m2 = d.length >= 11 ? medPos(d.slice(8, 11)) : 0;
  const steps: number[] = [];
  if (p3 > 0) steps.push(lr(L, p3) / 3);
  if (m1 > 0 && m2 > 0) steps.push(lr(m2, m1) / 3);
  return steps.length ? Math.min(...steps) : 0;
}

function proj(L: number, s: number): number {
  const c = Math.min(s, 0.2); // cap the daily growth rate
  if (c > 0.005) return (L * (Math.exp(c * 30) - Math.exp(c))) / (Math.exp(c) - 1);
  if (c < -0.005) return (L * (1 - Math.exp(c * 30))) / (1 - Math.exp(c));
  return 30 * L;
}

function main(): void {
  // Locate the input: explicit argv paths first, else the single .in
  // file mounted under /input (the grader mounts one case per run).
  let inPath = process.argv[2] || "";
  let outPath = process.argv[3] || "";
  if (!inPath) {
    const dir = existsSync("/input") ? "/input" : "input";
    const files = readdirSync(dir).filter((f) => f.endsWith(".in")).sort();
    if (!files.length) throw new Error("no .in file found");
    inPath = join(dir, files[0]);
  }
  if (!outPath) {
    const id = basename(inPath).replace(/\.in$/, "");
    const dir = existsSync("/output") ? "/output" : "output";
    mkdirSync(dir, { recursive: true });
    outPath = join(dir, id + ".out");
  }
  const snap = JSON.parse(readFileSync(inPath, "utf8"));
  const rows: { id: string; ratio: number; adj: number }[] = [];
  for (const g of snap.games ?? []) {
    if (typeof g.visits !== "number" || g.visits >= 25000) continue;
    const d: number[] = Array.isArray(g.daily_visits) ? g.daily_visits : [];
    if (!d.length) continue;
    const L = medPos(d.slice(-3));
    const s = d.length < 14 ? slopeShort(d) : slope3w(d);
    const gap = Math.max(100000 - g.visits, 1);
    const ratio = proj(L, s) / gap;
    // Spike correction, ranking only: when one day dwarfs the game's
    // own median day, the last-3 median is inflated by that spike, so
    // shrink the ranking level toward twice the median day. The gate
    // and the pick count below still use the uncorrected ratio.
    const md = medPos(d); // median of the game's positive days
    const mx = d.reduce((a, b) => Math.max(a, b), 0);
    const Lc = md > 0 && mx / md > 2.5 ? Math.min(L, md * 2) : L;
    const ratioR = proj(Lc, s) / gap;
    const favr = (g.favorites ?? 0) / Math.max(g.visits, 1);
    const adj = Math.log(Math.max(ratioR, 1e-6)) + 0.3 * Math.log(Math.max(favr, 0.005) / 0.05);
    rows.push({ id: String(g.id), ratio, adj });
  }
  // Highest adjusted score first; ratio then id break ties deterministically.
  rows.sort((a, b) => b.adj - a.adj || b.ratio - a.ratio || (a.id < b.id ? -1 : 1));
  let picks: string[] = [];
  if (rows.length) {
    const top = rows[0].ratio;
    const count = rows.filter((r) => r.ratio > 1).length;
    const empty = top < 1.7 && !(count >= 2 && top >= 1.3);
    if (!empty) picks = rows.slice(0, Math.min(10, Math.max(2, count))).map((r) => r.id);
  }
  writeFileSync(outPath, JSON.stringify({ ranked: picks }) + "\n");
}
main();
